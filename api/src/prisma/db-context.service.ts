import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AsyncLocalStorage } from 'node:async_hooks';
import { PrismaService } from './prisma.service.js';
import { DomainException } from '../common/errors/domain.exception.js';

/** RLS identity applied to one database transaction. */
export interface DbContext {
  readonly userId?: string;
  readonly organisationId?: string;
  readonly requestId?: string;
}

/** Database-verified principal fields accepted when propagating request RLS context. */
export interface VerifiedPrincipalContext {
  readonly userId: string;
  readonly activeOrganisationId: string | null;
  readonly platformRole: 'USER' | 'ADMIN';
}

/** Tenant role read under the caller's RLS context. */
export type VerifiedOrganisationRole = 'ORG_ADMIN' | 'ORG_STAFF';

/** Callback allowed to write the mandatory system audit event. */
export type SystemAuditWriter = (
  tx: Prisma.TransactionClient,
  reason: string,
) => Promise<void>;
/** Registers work that must run only after the enclosing transaction commits. */
export type AfterCommit = (callback: () => Promise<void>) => void;

/** Explicit transaction-bound data access. Never fall back to the root client inside fn. */
@Injectable()
export class DbContextService {
  private readonly transactionScope = new AsyncLocalStorage<boolean>();
  /** Creates the transaction wrapper over the singleton Prisma client. */
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Runs all work on a transaction with transaction-local RLS settings.
   * Supabase transaction poolers may move each transaction to a different backend.
   * Never use session-level SET: it can leak identity through pooled connections.
   * `set_config(..., true)` lasts only to commit or rollback. Prisma uses prepared
   * statements; the pooler's version/configuration determines whether its compatibility
   * flag is needed, so check the deployed Supavisor settings before changing the URL.
   */
  async run<T>(
    ctx: DbContext,
    fn: (tx: Prisma.TransactionClient, afterCommit: AfterCommit) => Promise<T>,
  ): Promise<T> {
    return this.runInternal({ ...ctx, isPlatformAdmin: false }, fn);
  }

  private async runInternal<T>(
    ctx: DbContext & { readonly isPlatformAdmin: boolean },
    fn: (tx: Prisma.TransactionClient, afterCommit: AfterCommit) => Promise<T>,
  ): Promise<T> {
    if (this.transactionScope.getStore())
      throw new Error('Nested DbContextService transactions are prohibited');
    const hooks: Array<() => Promise<void>> = [];
    const value = await this.transactionScope.run(true, () =>
      this.prisma.$transaction(
        async (tx) => {
          await tx.$queryRaw`SELECT
        set_config('app.user_id', ${ctx.userId ?? ''}, true),
        set_config('app.org_id', ${ctx.organisationId ?? ''}, true),
        set_config('app.is_platform_admin', ${ctx.isPlatformAdmin === true ? 'true' : 'false'}, true),
        set_config('app.request_id', ${ctx.requestId ?? ''}, true)
      `;
          return fn(tx, (callback) => hooks.push(callback));
        },
        {
          maxWait: 5000,
          timeout: 15000,
          isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
        },
      ),
    );
    for (const hook of hooks) await hook();
    return value;
  }

  /** Runs a request in the user's active tenant. */
  runAsUser<T>(
    userId: string,
    organisationId: string | undefined,
    fn: (tx: Prisma.TransactionClient, afterCommit: AfterCommit) => Promise<T>,
    requestId?: string,
  ): Promise<T> {
    return this.run(
      {
        userId,
        ...(organisationId ? { organisationId } : {}),
        ...(requestId ? { requestId } : {}),
      },
      fn,
    );
  }

  /** Runs work with roles loaded by JwtAuthGuard, including verified platform-admin RLS. */
  runAsPrincipal<T>(
    principal: VerifiedPrincipalContext,
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
    requestId?: string,
  ): Promise<T> {
    return this.runInternal(
      {
        userId: principal.userId,
        ...(principal.activeOrganisationId
          ? { organisationId: principal.activeOrganisationId }
          : {}),
        isPlatformAdmin: principal.platformRole === 'ADMIN',
        ...(requestId ? { requestId } : {}),
      },
      async (tx) => fn(tx),
    );
  }

  /** Runs verified-principal work in an explicitly selected organisation. */
  runAsPrincipalInOrganisation<T>(
    principal: VerifiedPrincipalContext,
    organisationId: string,
    fn: (
      tx: Prisma.TransactionClient,
      afterCommit: AfterCommit,
      organisationRole: VerifiedOrganisationRole | null,
    ) => Promise<T>,
    options: { readonly lockOrganisation?: boolean } = {},
    requestId?: string,
  ): Promise<T> {
    return this.runInternal(
      {
        userId: principal.userId,
        organisationId,
        isPlatformAdmin: principal.platformRole === 'ADMIN',
        ...(requestId ? { requestId } : {}),
      },
      async (tx, afterCommit) => {
        if (options.lockOrganisation) {
          await tx.$queryRaw`
            SELECT id FROM organisations
            WHERE id = ${organisationId}::uuid
            FOR UPDATE
          `;
        }
        if (principal.platformRole === 'ADMIN') {
          return fn(tx, afterCommit, null);
        }
        const memberships = options.lockOrganisation
          ? await tx.$queryRaw<Array<{ role: VerifiedOrganisationRole }>>`
              SELECT role FROM organisation_members
              WHERE user_id = ${principal.userId}::uuid
                AND organisation_id = ${organisationId}::uuid
              FOR SHARE
            `
          : await tx.$queryRaw<Array<{ role: VerifiedOrganisationRole }>>`
              SELECT role FROM organisation_members
              WHERE user_id = ${principal.userId}::uuid
                AND organisation_id = ${organisationId}::uuid
            `;
        const membership = memberships[0];
        if (!membership) {
          throw new DomainException(
            'NOT_FOUND',
            'The requested resource was not found.',
            404,
          );
        }
        return fn(tx, afterCommit, membership.role);
      },
    );
  }

  /** Bootstrap context for inserting a user whose id is already allocated. */
  runAsNewUser<T>(
    id: string,
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.run({ userId: id }, fn);
  }

  /** Bootstrap context for creating an organisation and its initial membership. */
  runAsNewOrg<T>(
    userId: string,
    organisationId: string,
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.run({ userId, organisationId }, fn);
  }

  /** Executes audited system work; callers must provide the database audit writer. */
  async runAsSystem<T>(
    reason: string,
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
    audit: SystemAuditWriter,
  ): Promise<T> {
    if (!reason.trim())
      throw new Error('A system operation reason is required');
    return this.runInternal({ isPlatformAdmin: true }, async (tx) => {
      const result = await fn(tx);
      await audit(tx, reason.trim());
      return result;
    });
  }

  /** Retries bounded serialization and deadlock failures with jitter. */
  async withRetry<T>(operation: () => Promise<T>, maxAttempts = 3): Promise<T> {
    if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 5) {
      throw new Error('maxAttempts must be between 1 and 5');
    }
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await operation();
      } catch (error) {
        const code =
          error instanceof Prisma.PrismaClientKnownRequestError
            ? error.code
            : undefined;
        const pgCode =
          typeof error === 'object' && error !== null && 'meta' in error
            ? (error.meta as { code?: string }).code
            : undefined;
        const retryable =
          code === 'P2034' || pgCode === '40001' || pgCode === '40P01';
        if (!retryable || attempt >= maxAttempts) throw error;
        const cap = Math.min(250, 25 * 2 ** (attempt - 1));
        await new Promise((resolve) =>
          setTimeout(resolve, Math.floor(Math.random() * cap)),
        );
      }
    }
  }
}
