import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { AuthPrincipal } from '../auth/auth.types.js';
import { DbContextService } from '../prisma/db-context.service.js';
import type { AuditQuery } from './audit.controller.js';

/** Data accepted for one auditable action; metadata must be operational only. */
export interface AuditEntry {
  readonly organisationId?: string;
  readonly actorUserId?: string;
  readonly action: string;
  readonly entityType: string;
  readonly entityId?: string;
  readonly requestId?: string;
  readonly metadata?: Readonly<
    Record<string, string | number | boolean | null>
  >;
}

const forbiddenKey =
  /(?:email|name|phone|address|password|token|health|medical|disability|justification|notes|diagnos|condition|ciphertext)/i;
const allowedMetadataKeys = new Set([
  'reason',
  'count',
  'status',
  'fromStatus',
  'toStatus',
  'category',
  'result',
  'source',
  'eventType',
  'policyVersion',
  'deviceId',
  'requestType',
]);

/** Rejects metadata fields outside the operational allow-list. */
export function scrubAuditMetadata(
  metadata: Readonly<Record<string, unknown>>,
): Readonly<Record<string, string | number | boolean | null>> {
  for (const [key, value] of Object.entries(metadata)) {
    if (forbiddenKey.test(key) || !allowedMetadataKeys.has(key))
      throw new Error('Audit metadata contains a prohibited key');
    if (typeof value === 'object' && value !== null)
      throw new Error('Audit metadata values must be scalar');
    if (
      typeof value === 'string' &&
      (value.length > 256 || /\b[^\s@]+@[^\s@]+\.[^\s@]+\b/.test(value))
    ) {
      throw new Error('Audit metadata contains prohibited text');
    }
    if (
      key === 'reason' &&
      typeof value === 'string' &&
      !/^[A-Za-z][A-Za-z0-9._:-]{2,127}$/.test(value)
    ) {
      throw new Error(
        'System audit reasons must use an operational reason code',
      );
    }
  }
  return metadata as Readonly<Record<string, string | number | boolean | null>>;
}

/** Inserts append-only audit events using the caller's transaction. */
@Injectable()
export class AuditService {
  constructor(private readonly contexts: DbContextService) {}

  /** Lists a bounded page with keyset pagination and tenant-local RLS. */
  async list(principal: AuthPrincipal, query: AuditQuery, admin: boolean, requestId?: string) {
    const limit = query.limit === undefined ? 50 : Number(query.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new BadRequestException('limit must be between 1 and 100');
    const cursor = query.cursor === undefined ? undefined : query.cursor;
    if (cursor !== undefined && (!/^[1-9][0-9]{0,18}$/.test(cursor) || BigInt(cursor) > 9_223_372_036_854_775_807n)) throw new BadRequestException('cursor must be a positive chain sequence');
    const from = this.date(query.from, 'from');
    const to = this.date(query.to, 'to');
    if (from && to && from > to) throw new BadRequestException('from must be before to');
    if (query.actor && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(query.actor)) throw new BadRequestException('actor must be a UUID');
    for (const [name, value] of [['action', query.action], ['entityType', query.entityType]] as const) if (value && (value.length > 128 || !/^[a-zA-Z0-9_.:-]+$/.test(value))) throw new BadRequestException(`${name} is invalid`);
    if (admin && query.chainKey && query.chainKey !== 'platform' && !/^[0-9a-f-]{36}$/i.test(query.chainKey)) throw new BadRequestException('chainKey is invalid');
    return this.contexts.runAsPrincipal(principal, async (tx) => {
      const organisationId = admin ? undefined : principal.activeOrganisationId;
      if (!admin && !organisationId) throw new BadRequestException('An active organisation is required');
      const rows = await tx.auditLog.findMany({
        where: {
          chainKey: admin ? (query.chainKey ?? 'platform') : organisationId ?? 'platform',
          ...(cursor ? { chainSeq: { lt: BigInt(cursor) } } : {}),
          ...(query.action ? { action: query.action } : {}),
          ...(query.entityType ? { entityType: query.entityType } : {}),
          ...(query.actor ? { actorUserId: query.actor } : {}),
          ...(from || to ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {}),
        }, orderBy: { chainSeq: 'desc' }, take: limit + 1,
        select: { id: true, chainKey: true, chainSeq: true, organisationId: true, actorUserId: true, action: true, entityType: true, entityId: true, requestId: true, metadata: true, prevHash: true, rowHash: true, createdAt: true },
      });
      const hasMore = rows.length > limit;
      const page = rows.slice(0, limit).map((row) => ({ ...row, id: row.id.toString(), chainSeq: row.chainSeq.toString(), metadata: filterAuditMetadata((row.metadata ?? {}) as Record<string, unknown>) }));
      return { items: page, nextCursor: hasMore ? page.at(-1)?.chainSeq ?? null : null };
    }, requestId);
  }

  /** Verifies at most 1,000 consecutive links using the database canonical hash. */
  async verifyChain(principal: AuthPrincipal, chainKey: string, fromSeq: string, limit: number, admin: boolean) {
    if (chainKey !== 'platform' && !/^[0-9a-f-]{36}$/i.test(chainKey)) throw new BadRequestException('chainKey is invalid');
    if (!admin && (!principal.activeOrganisationId || chainKey !== principal.activeOrganisationId)) throw new BadRequestException('chainKey is outside the active organisation');
    if (!/^[1-9][0-9]{0,18}$/.test(fromSeq) || BigInt(fromSeq) > 9_223_372_036_854_775_807n || !Number.isInteger(limit) || limit < 1 || limit > 1000) throw new BadRequestException('Verification range is invalid');
    const rows = await this.contexts.runAsPrincipal(principal, (tx) => tx.$queryRaw<Array<{ checked: number; first_broken_seq: bigint | null; next_seq: bigint | null }>>`SELECT checked, first_broken_seq, next_seq FROM audit_verify_chain(${chainKey}, ${BigInt(fromSeq)}, ${limit})`);
    const row = rows[0];
    return { chainKey, fromSeq, checked: row?.checked ?? 0, firstBrokenSeq: row?.first_broken_seq?.toString() ?? null, nextSeq: row?.next_seq?.toString() ?? null, valid: row?.first_broken_seq === null };
  }

  private date(value: string | undefined, name: string): Date | undefined {
    if (value === undefined) return undefined;
    const result = new Date(value);
    if (!Number.isFinite(result.getTime())) throw new BadRequestException(`${name} must be an ISO date`);
    return result;
  }
  /** Validates metadata and inserts a trigger-hashed audit row. */
  async record(tx: Prisma.TransactionClient, entry: AuditEntry): Promise<void> {
    const metadata = scrubAuditMetadata(entry.metadata ?? {});
    await tx.$executeRaw`
      INSERT INTO audit_logs (chain_key, organisation_id, actor_user_id, action, entity_type, entity_id, request_id, metadata)
      VALUES (
        ${entry.organisationId ?? 'platform'}, ${entry.organisationId ?? null}::uuid, ${entry.actorUserId ?? null}::uuid,
        ${entry.action}, ${entry.entityType}, ${entry.entityId ?? null}, ${entry.requestId ?? null},
        ${JSON.stringify(metadata)}::jsonb
      )
    `;
  }

  /** Audits system jobs with the required human-readable reason. */
  writeSystemAction(
    tx: Prisma.TransactionClient,
    reason: string,
  ): Promise<void> {
    return this.record(tx, {
      action: 'system.operation',
      entityType: 'system',
      metadata: { reason },
    });
  }
}

/** Retains only metadata keys approved by the audit allow-list. */
export function filterAuditMetadata(metadata: Readonly<Record<string, unknown>>): Readonly<Record<string, string | number | boolean | null>> {
  const safe: Record<string, string | number | boolean | null> = {};
  for (const [key, value] of Object.entries(metadata)) {
    if (!allowedMetadataKeys.has(key) || forbiddenKey.test(key) || (typeof value === 'object' && value !== null)) continue;
    try { Object.assign(safe, scrubAuditMetadata({ [key]: value })); } catch { /* Drop invalid metadata instead of failing the page. */ }
  }
  return safe;
}
