import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service.js';
import type { AuthPrincipal } from '../auth/auth.types.js';
import { CryptoService } from '../crypto/crypto.service.js';
import { mapWorkflowError } from '../common/errors/workflow-error.js';
import { IdempotencyService } from '../common/idempotency/idempotency.service.js';
import { DbContextService } from '../prisma/db-context.service.js';
import { transitionDevice } from '../devices/device.machine.js';
import {
  DOMAIN_EVENT_PORT,
  type DomainEventPort,
} from '../common/events/domain-event.port.js';
import type { CreateInspectionDto } from '../requests/requests.dto.js';
import { WorkflowRepository } from '../requests/workflow.repository.js';
import { DomainException } from '../common/errors/domain.exception.js';

/** Immutable inspection insertion and inventory disposition in one transaction. */
@Injectable()
export class InspectionsService {
  constructor(
    private readonly contexts: DbContextService,
    private readonly repo: WorkflowRepository,
    private readonly audit: AuditService,
    private readonly idem: IdempotencyService,
    private readonly crypto: CryptoService,
    @Inject(DOMAIN_EVENT_PORT) private readonly events: DomainEventPort,
  ) {}
  /** Records inspection and applies the state and grade atomically. */
  async create(
    p: AuthPrincipal,
    deviceId: string,
    dto: CreateInspectionDto,
    keyValue?: string,
    requestId?: string,
  ) {
    if (
      dto.notes &&
      /(?:patient|diagnos|medical|disabilit|symptom|treatment|medication|health data)/i.test(
        dto.notes,
      )
    )
      throw new DomainException(
        'VALIDATION_ERROR',
        'Inspection notes must be operational and non-clinical.',
        400,
      );
    const org = p.activeOrganisationId;
    if (!org || !p.organisationRole) throw new NotFoundException();
    const key = this.idem.validateKey(keyValue);
    const path = `/devices/${deviceId}/inspections`;
    const hash = this.crypto.sha256Hex(JSON.stringify(dto));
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
                const device = await this.repo.lockDevice(tx, deviceId);
                if (
                  !device ||
                  device.organisationId !== org ||
                  device.deletedAt
                )
                  throw new NotFoundException();
                if (dto.loanId) {
                  const initialLoan = await this.repo.findLoan(tx, dto.loanId);
                  if (
                    !initialLoan ||
                    initialLoan.deviceId !== deviceId ||
                    initialLoan.organisationId !== org
                  )
                    throw new NotFoundException();
                  const loan = await this.repo.lockLoan(tx, dto.loanId);
                  if (!loan || loan.status !== 'RETURNED')
                    throw new ConflictException(
                      'Only a returned loan may be inspected against a loan record.',
                    );
                }
                const next = transitionDevice(
                  device.status,
                  'INSPECT',
                  p.platformRole === 'ADMIN'
                    ? 'ADMIN'
                    : (verifiedRole ?? 'SYSTEM'),
                  {
                    grade: dto.conditionGrade,
                    sanitised: dto.sanitised,
                    outcome: dto.outcome,
                  },
                );
                const inspection = await this.repo.createInspection(tx, {
                  deviceId,
                  organisationId: org,
                  inspectorId: p.userId,
                  loanId: dto.loanId ?? null,
                  conditionGrade: dto.conditionGrade,
                  sanitised: dto.sanitised,
                  checklist: dto.checklist as unknown as Prisma.InputJsonValue,
                  ...(dto.notes ? { notes: dto.notes } : {}),
                });
                await this.repo.updateDevice(
                  tx,
                  deviceId,
                  next,
                  dto.conditionGrade,
                );
                await this.audit.record(tx, {
                  organisationId: org,
                  actorUserId: p.userId,
                  action: 'device.inspected',
                  entityType: 'device_inspection',
                  entityId: inspection.id,
                  ...(requestId ? { requestId } : {}),
                  metadata: {
                    fromStatus: device.status,
                    toStatus: next,
                    eventType: 'device.inspected',
                    result: dto.outcome,
                  },
                });
                afterCommit(() =>
                  this.events.dispatch({
                    type: 'device.inspected',
                    ids: {
                      inspectionId: inspection.id,
                      deviceId,
                      organisationId: org,
                      ...(dto.loanId ? { loanId: dto.loanId } : {}),
                    },
                  }),
                );
                return {
                  statusCode: 201,
                  body: {
                    id: inspection.id,
                    deviceId,
                    organisationId: org,
                    loanId: dto.loanId ?? null,
                    conditionGrade: dto.conditionGrade,
                    sanitised: dto.sanitised,
                    checklist: {
                      structuralIntegrity: dto.checklist.structuralIntegrity,
                      wheelsAndBrakes: dto.checklist.wheelsAndBrakes,
                      cleanliness: dto.checklist.cleanliness,
                      accessories: dto.checklist.accessories,
                    },
                    createdAt: inspection.createdAt.toISOString(),
                    deviceStatus: next,
                  },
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
}
