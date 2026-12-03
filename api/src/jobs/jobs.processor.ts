import { Processor, WorkerHost, InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Job, Queue } from 'bullmq';
import type { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service.js';
import { CryptoService } from '../crypto/crypto.service.js';
import { DbContextService } from '../prisma/db-context.service.js';
import { NotificationEventsService } from '../notifications/notification-events.service.js';
import { ChainHeadExportService } from './chain-head-export.service.js';

const TASKS = ['expire_requests', 'loan_reminders', 'purge_expired', 'verify_audit', 'export_chain_heads', 'rotate_kek', 'retain_justifications'] as const;
type MaintenanceTask = typeof TASKS[number];
/** Bounded, idempotent maintenance tasks protected by transaction advisory locks. */
@Processor('maintenance', { concurrency: 1, stalledInterval: 30_000, maxStalledCount: 1 })
@Injectable()
export class JobsProcessor extends WorkerHost {
  private readonly logger = new Logger(JobsProcessor.name);
  constructor(private readonly contexts: DbContextService, private readonly audit: AuditService, private readonly crypto: CryptoService, private readonly config: ConfigService, private readonly notifications: NotificationEventsService, private readonly chainHeads: ChainHeadExportService, @InjectQueue('maintenance') private readonly queue: Queue) { super(); }

  /** Runs a single allow-listed task; unknown names fail visibly without side effects. */
  async process(job: Job<{ readonly task: string }>): Promise<void> {
    if (!TASKS.includes(job.data.task as MaintenanceTask)) throw new Error('Unknown maintenance task');
    const task = job.data.task as MaintenanceTask;
    const lock = await this.contexts.runAsSystem(`job.${task}`, async (tx) => {
      const acquired = await tx.$queryRaw<Array<{ locked: boolean }>>`SELECT pg_try_advisory_xact_lock(hashtextextended(${'accessloop:job:' + task}, 0)) AS locked`;
      if (!acquired[0]?.locked) return { skipped: true };
      if (task === 'expire_requests') await this.expire(tx);
      else if (task === 'purge_expired') await this.purge(tx);
      else if (task === 'loan_reminders') await this.reminders(tx);
      else if (task === 'verify_audit') await this.verify(tx);
      else if (task === 'rotate_kek') await this.rotate(tx);
      else if (task === 'retain_justifications') await this.retain(tx);
      return { skipped: false };
    }, (tx, reason) => this.audit.writeSystemAction(tx, reason));
    if (lock.skipped) return;
    if (task === 'export_chain_heads') await this.chainHeads.exportBatch();
  }

  private async expire(tx: Prisma.TransactionClient): Promise<void> {
    const rows = await tx.deviceRequest.findMany({ where: { status: 'PENDING', requestedDueAt: { lt: new Date() } }, select: { id: true, organisationId: true }, orderBy: { requestedDueAt: 'asc' }, take: 100 });
    for (const row of rows) {
      const changed = await tx.deviceRequest.updateMany({ where: { id: row.id, status: 'PENDING' }, data: { status: 'EXPIRED' } });
      if (changed.count) await this.audit.record(tx, { organisationId: row.organisationId, action: 'request.expired', entityType: 'device_request', entityId: row.id, metadata: { fromStatus: 'PENDING', toStatus: 'EXPIRED', eventType: 'request.expired' } });
    }
  }

  private async purge(tx: Prisma.TransactionClient): Promise<void> {
    await tx.$executeRaw`WITH batch AS (SELECT id FROM idempotency_keys WHERE expires_at < now() ORDER BY expires_at LIMIT 1000 FOR UPDATE SKIP LOCKED) DELETE FROM idempotency_keys k USING batch WHERE k.id = batch.id`;
    await tx.$executeRaw`WITH batch AS (SELECT id FROM refresh_tokens WHERE expires_at < now() OR (revoked_at < now() - interval '7 days') ORDER BY expires_at LIMIT 1000 FOR UPDATE SKIP LOCKED) DELETE FROM refresh_tokens t USING batch WHERE t.id = batch.id`;
  }

  private async reminders(tx: Prisma.TransactionClient): Promise<void> {
    const now = new Date(); const soon = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const due = await tx.loan.findMany({ where: { status: 'ACTIVE', dueAt: { gt: now, lte: soon }, dueSoonReminderAt: null }, select: { id: true, borrowerId: true, dueAt: true }, take: 100, orderBy: { dueAt: 'asc' } });
    for (const loan of due) {
      const queued = await this.notifications.enqueue({ type: 'loan.due_soon', recipientUserId: loan.borrowerId, entityId: loan.id, locale: 'en' });
      if (queued) await tx.loan.updateMany({ where: { id: loan.id, dueSoonReminderAt: null }, data: { dueSoonReminderAt: now } });
    }
    const late = await tx.loan.findMany({ where: { status: 'ACTIVE', dueAt: { lt: now }, overdueReminderAt: null }, select: { id: true, borrowerId: true }, take: 100, orderBy: { dueAt: 'asc' } });
    for (const loan of late) {
      const queued = await this.notifications.enqueue({ type: 'loan.overdue', recipientUserId: loan.borrowerId, entityId: loan.id, locale: 'en' });
      if (queued) await tx.loan.updateMany({ where: { id: loan.id, overdueReminderAt: null }, data: { overdueReminderAt: now } });
    }
  }

  private async verify(tx: Prisma.TransactionClient): Promise<void> {
    const state = await tx.$queryRaw<Array<{ last_chain_key: string }>>`SELECT last_chain_key FROM audit_verification_state WHERE singleton = true FOR UPDATE`;
    const lastChainKey = state[0]?.last_chain_key ?? '';
    let chains = await tx.$queryRaw<Array<{ chain_key: string }>>`SELECT DISTINCT chain_key FROM audit_logs WHERE chain_key > ${lastChainKey} ORDER BY chain_key LIMIT 100`;
    if (chains.length === 0 && lastChainKey) {
      await tx.$executeRaw`UPDATE audit_verification_state SET last_chain_key = '' WHERE singleton = true`;
      chains = await tx.$queryRaw<Array<{ chain_key: string }>>`SELECT DISTINCT chain_key FROM audit_logs ORDER BY chain_key LIMIT 100`;
    }
    for (const chain of chains) {
      const cursor = await tx.$queryRaw<Array<{ next_seq: bigint }>>`SELECT next_seq FROM audit_verification_cursors WHERE chain_key = ${chain.chain_key} FOR UPDATE`;
      let nextSeq = cursor[0]?.next_seq ?? 1n;
      const max = await tx.$queryRaw<Array<{ max_seq: bigint | null }>>`SELECT max(chain_seq) AS max_seq FROM audit_logs WHERE chain_key = ${chain.chain_key}`;
      if (max[0]?.max_seq !== null && nextSeq > (max[0]?.max_seq ?? 0n)) nextSeq = 1n;
      const result = await tx.$queryRaw<Array<{ checked: number; first_broken_seq: bigint | null; next_seq: bigint }>>`SELECT checked, first_broken_seq, next_seq FROM audit_verify_chain(${chain.chain_key}, ${nextSeq}, 1000)`;
      if (result[0]?.first_broken_seq !== null) this.logger.error({ chainKey: chain.chain_key, brokenSeq: result[0]?.first_broken_seq?.toString() }, 'Audit chain verification failed');
      else await tx.$executeRaw`INSERT INTO audit_verification_cursors(chain_key, next_seq, checked_at) VALUES (${chain.chain_key}, ${result[0]?.next_seq ?? nextSeq}, now()) ON CONFLICT (chain_key) DO UPDATE SET next_seq = EXCLUDED.next_seq, checked_at = EXCLUDED.checked_at`;
    }
    const nextChain = chains.at(-1)?.chain_key;
    await tx.$executeRaw`UPDATE audit_verification_state SET last_chain_key = ${chains.length === 100 ? nextChain ?? '' : ''} WHERE singleton = true`;
  }

  private async rotate(tx: Prisma.TransactionClient): Promise<void> {
    const currentId = this.config.getOrThrow<string>('CRYPTO_KEK_ID');
    const rows = await tx.deviceRequest.findMany({ where: { justificationCiphertext: { not: null }, encryptionKeyId: { not: currentId } }, select: { id: true, justificationCiphertext: true, encryptionKeyId: true }, take: 100, orderBy: { id: 'asc' } });
    for (const row of rows) {
      if (!row.justificationCiphertext || !row.encryptionKeyId) continue;
      try {
        const updated = await this.crypto.rewrap(row.justificationCiphertext, 'device_requests', 'justification_ciphertext', row.id);
        if (updated !== row.justificationCiphertext) await tx.deviceRequest.updateMany({ where: { id: row.id, justificationCiphertext: row.justificationCiphertext }, data: { justificationCiphertext: updated, encryptionKeyId: this.crypto.keyIdFromCiphertext(updated) } });
      } catch { this.logger.error({ entityId: row.id }, 'Ciphertext KEK rotation failed'); }
    }
  }

  private async retain(tx: Prisma.TransactionClient): Promise<void> {
    const days = this.config.getOrThrow<number>('RETENTION_JUSTIFICATION_DAYS');
    await tx.$executeRaw`WITH batch AS (SELECT r.id FROM device_requests r JOIN loans l ON l.request_id = r.id WHERE l.status = 'RETURNED' AND l.returned_at < now() - (${days} * interval '1 day') AND r.justification_ciphertext IS NOT NULL ORDER BY l.returned_at LIMIT 100 FOR UPDATE OF r SKIP LOCKED) UPDATE device_requests r SET justification_ciphertext = NULL, encryption_key_id = NULL FROM batch WHERE r.id = batch.id`;
  }
}
