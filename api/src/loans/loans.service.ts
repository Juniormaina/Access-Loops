import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service.js';
import { mapWorkflowError } from '../common/errors/workflow-error.js';
import { IdempotencyService } from '../common/idempotency/idempotency.service.js';
import { parsePageOptions } from '../common/pagination/keyset-pagination.js';
import type { AuthPrincipal } from '../auth/auth.types.js';
import { DbContextService } from '../prisma/db-context.service.js';
import { transitionDevice } from '../devices/device.machine.js';
import { transitionLoan, type LoanEvent } from './loan.machine.js';
import { WorkflowRepository } from '../requests/workflow.repository.js';
import {
  DOMAIN_EVENT_PORT,
  type DomainEventPort,
} from '../common/events/domain-event.port.js';
import { Inject } from '@nestjs/common';
import { CryptoService } from '../crypto/crypto.service.js';
import { DomainException } from '../common/errors/domain.exception.js';

/** Loan custody transitions and safe borrower/tenant views. */
@Injectable()
export class LoansService {
  constructor(
    private readonly contexts: DbContextService,
    private readonly repo: WorkflowRepository,
    private readonly audit: AuditService,
    private readonly idem: IdempotencyService,
    private readonly crypto: CryptoService,
    @Inject(DOMAIN_EVENT_PORT) private readonly events: DomainEventPort,
  ) {}
  /** Lists own loans and derives overdue from ACTIVE plus dueAt. */
  listOwn(p: AuthPrincipal, limit?: string, cursor?: string) {
    const page = this.parsePage(limit, cursor);
    return this.contexts.runAsUser(
      p.userId,
      p.activeOrganisationId ?? undefined,
      async (tx) => {
        const rows = await this.repo.listOwnLoans(
          tx,
          p.userId,
          page.limit + 1,
          page.cursor
            ? { createdAt: new Date(page.cursor.createdAt), id: page.cursor.id }
            : undefined,
        );
        return this.page(rows.slice(0, page.limit), rows.length > page.limit);
      },
    );
  }
  /** Lists tenant loans, optionally filtered to server-derived overdue records. */
  listOrganisation(
    p: AuthPrincipal,
    overdue: boolean,
    limit?: string,
    cursor?: string,
  ) {
    const org = p.activeOrganisationId;
    if (!org || !p.organisationRole) throw new NotFoundException();
    const page = this.parsePage(limit, cursor);
    return this.contexts.runAsPrincipalInOrganisation(p, org, async (tx) => {
      const rows = await this.repo.listOrganisationLoans(
        tx,
        org,
        overdue,
        new Date(),
        page.limit + 1,
        page.cursor
          ? { createdAt: new Date(page.cursor.createdAt), id: page.cursor.id }
          : undefined,
      );
      return this.page(rows.slice(0, page.limit), rows.length > page.limit);
    });
  }
  /** Performs one serialized, idempotent custody event. */
  async transition(
    p: AuthPrincipal,
    id: string,
    event: LoanEvent,
    keyValue: string | undefined,
    requestId?: string,
  ) {
    const key = this.idem.validateKey(keyValue);
    const initial = await this.findVisible(p, id);
    const org = initial.organisationId;
    const path = `/loans/${id}/${event.toLowerCase()}`;
    const hash = this.crypto.sha256Hex('{}');
    try {
      return await this.contexts.withRetry(() =>
        this.contexts.runAsPrincipalInOrganisation(
          p,
          org,
          async (tx, afterCommit, verifiedRole) =>
            this.idem.execute(
              tx,
              {
                userId: p.userId,
                key,
                method: 'POST',
                path,
                requestHash: hash,
              },
              async () => {
                const device = await this.repo.lockDevice(tx, initial.deviceId);
                if (!device || device.organisationId !== org)
                  throw new NotFoundException();
                const loan = await this.repo.lockLoan(tx, id);
                if (
                  !loan ||
                  loan.organisationId !== org ||
                  loan.deviceId !== device.id
                )
                  throw new NotFoundException();
                const actor =
                  p.platformRole === 'ADMIN' ? 'ADMIN' : verifiedRole;
                if (!actor) throw new NotFoundException();
                const next = transitionLoan(loan.status, event, actor);
                let deviceNext = device.status;
                if (event === 'HANDOVER')
                  deviceNext = transitionDevice(
                    device.status,
                    'HANDOVER',
                    actor,
                  );
                if (event === 'RETURN')
                  deviceNext = transitionDevice(device.status, 'RETURN', actor);
                if (event === 'CANCEL') {
                  if (device.status !== 'RESERVED')
                    throw new ConflictException(
                      'Reserved device state is required.',
                    );
                  deviceNext = transitionDevice(
                    device.status,
                    'LOAN_CANCEL',
                    actor,
                  );
                }
                const now = new Date();
                await tx.loan.update({
                  where: { id },
                  data: {
                    status: next,
                    ...(event === 'HANDOVER' ? { handedOverAt: now } : {}),
                    ...(event === 'RETURN' ? { returnedAt: now } : {}),
                  },
                });
                await this.repo.updateDevice(tx, device.id, deviceNext);
                const verb =
                  event === 'HANDOVER'
                    ? 'handed_over'
                    : event === 'RETURN'
                      ? 'returned'
                      : 'cancelled';
                await this.audit.record(tx, {
                  organisationId: org,
                  actorUserId: p.userId,
                  action: `loan.${verb}`,
                  entityType: 'loan',
                  entityId: id,
                  ...(requestId ? { requestId } : {}),
                  metadata: {
                    fromStatus: loan.status,
                    toStatus: next,
                    eventType: `loan.${verb}`,
                  },
                });
                await this.audit.record(tx, {
                  organisationId: org,
                  actorUserId: p.userId,
                  action: `device.${verb}`,
                  entityType: 'device',
                  entityId: device.id,
                  ...(requestId ? { requestId } : {}),
                  metadata: {
                    fromStatus: device.status,
                    toStatus: deviceNext,
                    eventType: `device.${verb}`,
                  },
                });
                if (event === 'HANDOVER' || event === 'RETURN')
                  afterCommit(() =>
                    this.events.dispatch({
                      type:
                        event === 'HANDOVER'
                          ? 'loan.handed_over'
                          : 'loan.returned',
                      ids: {
                        loanId: id,
                        requestId: loan.requestId,
                        deviceId: device.id,
                        organisationId: org,
                      },
                    }),
                  );
                return {
                  statusCode: 200,
                  body: { id, status: next, deviceStatus: deviceNext },
                };
              },
            ),
          {},
          requestId,
        ),
      );
    } catch (error) {
      return mapWorkflowError(error);
    }
  }
  private async findVisible(p: AuthPrincipal, id: string) {
    const find = (tx: Prisma.TransactionClient) => this.repo.findLoan(tx, id);
    const loan =
      p.platformRole === 'ADMIN'
        ? await this.contexts.runAsPrincipal(p, find)
        : await this.contexts.runAsUser(
            p.userId,
            p.activeOrganisationId ?? undefined,
            find,
          );
    if (
      !loan ||
      (loan.organisationId !== p.activeOrganisationId &&
        p.platformRole !== 'ADMIN')
    )
      throw new NotFoundException();
    return loan;
  }
  private page(
    rows: readonly {
      id: string;
      createdAt: Date;
      status: string;
      dueAt: Date;
    }[],
    hasMore: boolean,
  ) {
    const last = rows.at(-1);
    return {
      items: rows.map((row) => ({
        ...row,
        overdue: row.status === 'ACTIVE' && row.dueAt < new Date(),
      })),
      nextCursor:
        hasMore && last
          ? Buffer.from(
              JSON.stringify({
                id: last.id,
                createdAt: last.createdAt.toISOString(),
              }),
            ).toString('base64url')
          : null,
    };
  }
  private parsePage(limit?: string, cursor?: string) {
    try {
      return parsePageOptions(limit, cursor, 100);
    } catch (error) {
      throw new DomainException(
        'VALIDATION_ERROR',
        error instanceof Error ? error.message : 'Invalid pagination.',
        400,
      );
    }
  }
}
