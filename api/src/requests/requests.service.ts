import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, type RequestStatus } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { AuditService } from '../audit/audit.service.js';
import { CryptoService } from '../crypto/crypto.service.js';
import { DomainException } from '../common/errors/domain.exception.js';
import { mapWorkflowError } from '../common/errors/workflow-error.js';
import { IdempotencyService } from '../common/idempotency/idempotency.service.js';
import { parsePageOptions } from '../common/pagination/keyset-pagination.js';
import type { AuthPrincipal } from '../auth/auth.types.js';
import { DbContextService } from '../prisma/db-context.service.js';
import { transitionRequest } from './request.machine.js';
import { transitionDevice } from '../devices/device.machine.js';
import type { CreateRequestDto, DecideRequestDto } from './requests.dto.js';
import { WorkflowRepository } from './workflow.repository.js';
import {
  DOMAIN_EVENT_PORT,
  type DomainEventPort,
} from '../common/events/domain-event.port.js';
import { Inject } from '@nestjs/common';

/** Request creation and decision use cases; all persistence stays in RLS transactions. */
@Injectable()
export class RequestsService {
  constructor(
    private readonly contexts: DbContextService,
    private readonly repo: WorkflowRepository,
    private readonly audit: AuditService,
    private readonly crypto: CryptoService,
    private readonly idem: IdempotencyService,
    private readonly config: ConfigService,
    @Inject(DOMAIN_EVENT_PORT) private readonly events: DomainEventPort,
  ) {}

  /** Creates a time-bounded request with an optional AAD-bound encrypted justification. */
  async create(
    principal: AuthPrincipal,
    dto: CreateRequestDto,
    keyValue: string | undefined,
    requestId?: string,
  ) {
    const key = this.idem.validateKey(keyValue);
    const path = '/requests';
    const requestHash = this.hash({
      deviceId: dto.deviceId,
      requestedStartsAt: dto.requestedStartsAt,
      requestedDueAt: dto.requestedDueAt,
      justification: dto.justification ?? null,
    });
    const startsAt = new Date(dto.requestedStartsAt);
    const dueAt = new Date(dto.requestedDueAt);
    try {
      return await this.contexts.runAsUser(
        principal.userId,
        principal.activeOrganisationId ?? undefined,
        async (tx, afterCommit) =>
          this.idem.execute(
            tx,
            {
              userId: principal.userId,
              key,
              method: 'POST',
              path,
              requestHash,
            },
            async () => {
              this.validatePeriod(startsAt, dueAt);
              await this.repo.lockRequester(tx, principal.userId);
              if (
                (await this.repo.countOpenRequests(tx, principal.userId)) >=
                this.config.getOrThrow<number>('REQUEST_OPEN_CAP_PER_USER')
              )
                throw new DomainException(
                  'REQUEST_LIMIT',
                  'Open request limit reached.',
                  409,
                );
              const device = await tx.assistiveDevice.findUnique({
                where: { id: dto.deviceId },
                include: {
                  organisation: {
                    select: { verificationStatus: true, deletedAt: true },
                  },
                },
              });
              if (
                !device ||
                device.deletedAt ||
                device.status !== 'AVAILABLE' ||
                device.organisation.deletedAt ||
                device.organisation.verificationStatus !== 'VERIFIED'
              )
                throw new NotFoundException();
              if (
                dto.justification &&
                !(await this.repo.hasActiveHealthDataConsent(
                  tx,
                  principal.userId,
                  this.config.getOrThrow<string>('HEALTH_DATA_POLICY_VERSION'),
                ))
              )
                throw new DomainException(
                  'CONSENT_REQUIRED',
                  'Current health-data processing consent is required to include justification.',
                  403,
                );
              const id = randomUUID();
              const ciphertext = dto.justification
                ? await this.crypto.encrypt(
                    dto.justification,
                    'device_requests',
                    'justification_ciphertext',
                    id,
                  )
                : null;
              const request = await this.repo.createRequest(tx, {
                id,
                userId: principal.userId,
                deviceId: device.id,
                organisationId: device.organisationId,
                requestedStartsAt: startsAt,
                requestedDueAt: dueAt,
                ...(ciphertext
                  ? {
                      justificationCiphertext: ciphertext,
                      encryptionKeyId:
                        this.crypto.keyIdFromCiphertext(ciphertext),
                    }
                  : {}),
              });
              await this.audit.record(tx, {
                ...(principal.activeOrganisationId === device.organisationId &&
                principal.organisationRole
                  ? { organisationId: device.organisationId }
                  : {}),
                actorUserId: principal.userId,
                action: 'request.created',
                entityType: 'device_request',
                entityId: request.id,
                ...(requestId ? { requestId } : {}),
                metadata: {
                  fromStatus: null,
                  toStatus: 'PENDING',
                  eventType: 'request.created',
                },
              });
              afterCommit(() =>
                this.events.dispatch({
                  type: 'request.created',
                  ids: {
                    requestId: request.id,
                    deviceId: device.id,
                    organisationId: device.organisationId,
                  },
                }),
              );
              return { statusCode: 201, body: this.requestResponse(request) };
            },
          ),
        requestId,
      );
    } catch (error) {
      return mapWorkflowError(error);
    }
  }

  /** Lists the caller's requests; encrypted justification is never selected. */
  async listOwn(
    principal: AuthPrincipal,
    rawLimit?: string,
    rawCursor?: string,
  ) {
    const page = this.page(rawLimit, rawCursor);
    return this.contexts.runAsUser(
      principal.userId,
      principal.activeOrganisationId ?? undefined,
      async (tx) => {
        const rows = await this.repo.listOwnRequests(
          tx,
          principal.userId,
          page.limit + 1,
          page.cursor
            ? { createdAt: new Date(page.cursor.createdAt), id: page.cursor.id }
            : undefined,
        );
        return this.pageResponse(
          rows.slice(0, page.limit),
          rows.length > page.limit,
        );
      },
    );
  }

  /** Lists tenant requests without selecting sensitive justification ciphertext. */
  async listOrganisation(
    principal: AuthPrincipal,
    status?: RequestStatus,
    rawLimit?: string,
    rawCursor?: string,
  ) {
    const orgId = principal.activeOrganisationId;
    if (!orgId || !principal.organisationRole) throw new NotFoundException();
    const page = this.page(rawLimit, rawCursor);
    return this.contexts.runAsPrincipalInOrganisation(
      principal,
      orgId,
      async (tx) => {
        const rows = await this.repo.listOrganisationRequests(
          tx,
          orgId,
          status,
          page.limit + 1,
          page.cursor
            ? { createdAt: new Date(page.cursor.createdAt), id: page.cursor.id }
            : undefined,
        );
        return this.pageResponse(
          rows.slice(0, page.limit),
          rows.length > page.limit,
        );
      },
    );
  }

  /** Reads detail for the requester or owning tenant; sensitive reads are audited. */
  async findOne(principal: AuthPrincipal, id: string, requestId?: string) {
    const query = async (tx: Prisma.TransactionClient) => {
      const row = await this.repo.findRequest(tx, id);
      if (!row) throw new NotFoundException();
      const isRequester = row.userId === principal.userId;
      const isTenant =
        principal.platformRole === 'ADMIN' ||
        (row.organisationId === principal.activeOrganisationId &&
          principal.organisationRole !== null);
      if (!isRequester && !isTenant) throw new NotFoundException();
      return {
        row,
        isTenant,
        result: {
          id: row.id,
          deviceId: row.deviceId,
          organisationId: row.organisationId,
          status: row.status,
          requestedStartsAt: row.requestedStartsAt,
          requestedDueAt: row.requestedDueAt,
          decisionReason: row.decisionReason,
          createdAt: row.createdAt,
        },
      };
    };
    const outcome =
      principal.platformRole === 'ADMIN'
        ? await this.contexts.runAsPrincipal(
            principal,
            (tx) => query(tx),
            requestId,
          )
        : await this.contexts.runAsUser(
            principal.userId,
            principal.activeOrganisationId ?? undefined,
            (tx) => query(tx),
            requestId,
          );
    let justification: string | null = null;
    let decryptFailed = false;
    const ciphertext = outcome.row.justificationCiphertext;
    if (
      ciphertext &&
      (await this.contexts.runAsUser(
        outcome.row.userId,
        outcome.row.organisationId,
        (tx) =>
          this.repo.hasActiveHealthDataConsent(
            tx,
            outcome.row.userId,
            this.config.getOrThrow<string>('HEALTH_DATA_POLICY_VERSION'),
          ),
        requestId,
      ))
    ) {
      const readSensitive = async () => {
        try {
          return {
            value: await this.crypto.decrypt(
              ciphertext,
              'device_requests',
              'justification_ciphertext',
              outcome.row.id,
            ),
            failed: false,
          };
        } catch {
          return { value: null, failed: true };
        }
      };
      const sensitive =
        principal.platformRole === 'ADMIN' || outcome.isTenant
          ? await this.contexts.runAsPrincipalInOrganisation(
              principal,
              outcome.row.organisationId,
              () => readSensitive(),
              {},
              requestId,
            )
          : await this.contexts.runAsUser(
              outcome.row.userId,
              outcome.row.organisationId,
              () => readSensitive(),
              requestId,
            );
      justification = sensitive.value;
      decryptFailed = sensitive.failed;
    }
    if (decryptFailed)
      throw new DomainException(
        'SENSITIVE_DATA_UNAVAILABLE',
        'Sensitive request details are unavailable.',
        500,
      );
    return { ...outcome.result, justification };
  }

  /** Cancels a request only for its requester while it is pending. */
  async cancel(
    principal: AuthPrincipal,
    id: string,
    keyValue: string | undefined,
    requestId?: string,
  ) {
    const key = this.idem.validateKey(keyValue);
    const initial = await this.getVisibleRequest(principal, id);
    const path = `/requests/${id}/cancel`;
    const hash = this.hash({});
    try {
      return await this.contexts.runAsUser(
        principal.userId,
        initial.organisationId,
        async (tx) =>
          this.idem.execute(
            tx,
            {
              userId: principal.userId,
              key,
              method: 'POST',
              path,
              requestHash: hash,
            },
            async () => {
              const row = await this.repo.lockRequest(tx, id);
              if (!row || row.userId !== principal.userId)
                throw new NotFoundException();
              const next = transitionRequest(row.status, 'CANCEL', 'REQUESTER');
              await this.repo.updateRequest(tx, id, { status: next });
              await this.audit.record(tx, {
                organisationId: row.organisationId,
                actorUserId: principal.userId,
                action: 'request.cancelled',
                entityType: 'device_request',
                entityId: id,
                ...(requestId ? { requestId } : {}),
                metadata: {
                  fromStatus: row.status,
                  toStatus: next,
                  eventType: 'request.cancelled',
                },
              });
              return { statusCode: 200, body: { id, status: next } };
            },
          ),
        requestId,
      );
    } catch (error) {
      return mapWorkflowError(error);
    }
  }

  /** Approves or rejects a pending request under device -> request -> loan locking order. */
  async decide(
    principal: AuthPrincipal,
    id: string,
    event: 'APPROVE' | 'REJECT',
    dto: DecideRequestDto,
    keyValue: string | undefined,
    requestId?: string,
  ) {
    if (
      /(?:patient|diagnos|medical|disabilit|symptom|treatment|medication|health data)/i.test(
        dto.reason,
      )
    )
      throw new DomainException(
        'VALIDATION_ERROR',
        'Decision reason must be operational and non-clinical.',
        400,
      );
    const key = this.idem.validateKey(keyValue);
    const initial = await this.getVisibleRequest(principal, id);
    const orgId = initial.organisationId;
    const path = `/requests/${id}/${event.toLowerCase()}`;
    const hash = this.hash({ reason: dto.reason });
    try {
      return await this.contexts.withRetry(() =>
        this.contexts.runAsPrincipalInOrganisation(
          principal,
          orgId,
          async (tx, afterCommit, verifiedRole) =>
            this.idem.execute(
              tx,
              {
                userId: principal.userId,
                key,
                method: 'POST',
                path,
                requestHash: hash,
              },
              async () => {
                const requestBeforeLock = await this.repo.findRequest(tx, id);
                if (!requestBeforeLock) throw new NotFoundException();
                const device = await this.repo.lockDevice(
                  tx,
                  requestBeforeLock.deviceId,
                );
                if (!device || device.organisationId !== orgId)
                  throw new NotFoundException();
                const row = await this.repo.lockRequest(tx, id);
                if (!row || row.organisationId !== orgId)
                  throw new NotFoundException();
                const actor =
                  principal.platformRole === 'ADMIN' ? 'ADMIN' : verifiedRole;
                if (!actor) throw new ForbiddenException();
                const next = transitionRequest(row.status, event, actor);
                let loanId: string | undefined;
                if (event === 'APPROVE') {
                  const grades = [
                    'EXCELLENT',
                    'GOOD',
                    'FAIR',
                    'POOR',
                    'UNSAFE',
                  ];
                  const grade = grades.indexOf(device.conditionGrade);
                  const threshold = grades.indexOf(
                    this.config.getOrThrow<string>(
                      'REQUEST_APPROVAL_MINIMUM_CONDITION',
                    ),
                  );
                  if (
                    device.deletedAt ||
                    device.status !== 'AVAILABLE' ||
                    grade > threshold ||
                    row.requestedDueAt <= new Date()
                  )
                    throw new ConflictException(
                      'Device or requested period is unavailable for approval.',
                    );
                  const deviceNext = transitionDevice(
                    device.status,
                    'APPROVE',
                    actor,
                  );
                  await this.repo.createLoan(tx, {
                    requestId: id,
                    deviceId: device.id,
                    borrowerId: row.userId,
                    organisationId: orgId,
                    status: 'SCHEDULED',
                    startsAt: row.requestedStartsAt,
                    dueAt: row.requestedDueAt,
                  });
                  const created = await tx.loan.findUnique({
                    where: { requestId: id },
                    select: { id: true },
                  });
                  loanId = created?.id;
                  await this.repo.updateDevice(tx, device.id, deviceNext);
                }
                await this.repo.updateRequest(tx, id, {
                  status: next,
                  decidedBy: { connect: { id: principal.userId } },
                  decidedAt: new Date(),
                  decisionReason: dto.reason,
                });
                await this.audit.record(tx, {
                  organisationId: orgId,
                  actorUserId: principal.userId,
                  action:
                    event === 'APPROVE'
                      ? 'request.approved'
                      : 'request.rejected',
                  entityType: 'device_request',
                  entityId: id,
                  ...(requestId ? { requestId } : {}),
                  metadata: {
                    fromStatus: row.status,
                    toStatus: next,
                    eventType:
                      event === 'APPROVE'
                        ? 'request.approved'
                        : 'request.rejected',
                  },
                });
                if (event === 'APPROVE')
                  await this.audit.record(tx, {
                    organisationId: orgId,
                    actorUserId: principal.userId,
                    action: 'device.reserved',
                    entityType: 'device',
                    entityId: device.id,
                    ...(requestId ? { requestId } : {}),
                    metadata: {
                      fromStatus: device.status,
                      toStatus: 'RESERVED',
                      eventType: 'device.reserved',
                    },
                  });
                afterCommit(() =>
                  this.events.dispatch({
                    type:
                      event === 'APPROVE'
                        ? 'request.approved'
                        : 'request.rejected',
                    ids: {
                      requestId: id,
                      deviceId: device.id,
                      organisationId: orgId,
                      ...(loanId ? { loanId } : {}),
                    },
                  }),
                );
                return {
                  statusCode: 200,
                  body: { id, status: next, ...(loanId ? { loanId } : {}) },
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

  /** Bounded, idempotent expiry worker interface; invocation is cron-owned in Step 6. */
  async expirePendingRequests(): Promise<number> {
    return this.contexts.runAsSystem(
      'request.expiry.batch',
      async (tx) => {
        const rows = await tx.deviceRequest.findMany({
          where: { status: 'PENDING', requestedDueAt: { lt: new Date() } },
          select: { id: true, organisationId: true },
          orderBy: { requestedDueAt: 'asc' },
          take: 100,
        });
        let expired = 0;
        for (const row of rows) {
          const result = await tx.deviceRequest.updateMany({
            where: { id: row.id, status: 'PENDING' },
            data: { status: 'EXPIRED' },
          });
          if (!result.count) continue;
          await this.audit.record(tx, {
            organisationId: row.organisationId,
            action: 'request.expired',
            entityType: 'device_request',
            entityId: row.id,
            metadata: {
              fromStatus: 'PENDING',
              toStatus: 'EXPIRED',
              eventType: 'request.expired',
            },
          });
          expired++;
        }
        return expired;
      },
      (tx, reason) => this.audit.writeSystemAction(tx, reason),
    );
  }

  private async getVisibleRequest(p: AuthPrincipal, id: string) {
    const read = (tx: Prisma.TransactionClient) =>
      this.repo.findRequest(tx, id);
    const row =
      p.platformRole === 'ADMIN'
        ? await this.contexts.runAsPrincipal(p, read)
        : await this.contexts.runAsUser(
            p.userId,
            p.activeOrganisationId ?? undefined,
            read,
          );
    if (!row) throw new NotFoundException();
    if (
      row.userId !== p.userId &&
      row.organisationId !== p.activeOrganisationId &&
      p.platformRole !== 'ADMIN'
    )
      throw new NotFoundException();
    return row;
  }
  private validatePeriod(start: Date, due: Date): void {
    const now = Date.now();
    const tolerance =
      this.config.getOrThrow<number>('REQUEST_START_PAST_TOLERANCE_SECONDS') *
      1000;
    const lead =
      this.config.getOrThrow<number>('REQUEST_MIN_LEAD_MINUTES') * 60_000;
    const duration = due.getTime() - start.getTime();
    if (
      !Number.isFinite(duration) ||
      start.getTime() < now + lead - tolerance ||
      duration <
        this.config.getOrThrow<number>('REQUEST_MIN_DURATION_MINUTES') *
          60_000 ||
      duration >
        this.config.getOrThrow<number>('REQUEST_MAX_DURATION_DAYS') * 86_400_000
    )
      throw new DomainException(
        'VALIDATION_ERROR',
        'Requested loan period is outside the allowed window.',
        400,
      );
  }
  private page(limit?: string, cursor?: string) {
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
  private pageResponse(
    rows: readonly { id: string; createdAt: Date }[],
    hasMore: boolean,
  ) {
    const last = rows.at(-1);
    return {
      items: rows,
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
  private requestResponse(request: {
    id: string;
    deviceId: string;
    organisationId: string;
    status: RequestStatus;
    requestedStartsAt: Date;
    requestedDueAt: Date;
    createdAt: Date;
  }) {
    return {
      id: request.id,
      deviceId: request.deviceId,
      organisationId: request.organisationId,
      status: request.status,
      requestedStartsAt: request.requestedStartsAt.toISOString(),
      requestedDueAt: request.requestedDueAt.toISOString(),
      createdAt: request.createdAt.toISOString(),
    };
  }
  private hash(value: unknown): string {
    return this.crypto.sha256Hex(JSON.stringify(value));
  }
}
