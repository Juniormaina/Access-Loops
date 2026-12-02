import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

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
  /** Validates metadata and inserts a trigger-hashed audit row. */
  async record(tx: Prisma.TransactionClient, entry: AuditEntry): Promise<void> {
    const metadata = scrubAuditMetadata(entry.metadata ?? {});
    await tx.$executeRaw`
      INSERT INTO audit_logs (chain_key, organisation_id, actor_user_id, action, entity_type, entity_id, request_id, metadata)
      VALUES (
        ${entry.organisationId ?? 'platform'}, ${entry.organisationId ?? null}, ${entry.actorUserId ?? null},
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
