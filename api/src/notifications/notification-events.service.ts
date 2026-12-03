import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';
import { AuditService } from '../audit/audit.service.js';
import type { DomainEvent, DomainEventPort } from '../common/events/domain-event.port.js';
import { DbContextService } from '../prisma/db-context.service.js';
import type { Queue } from 'bullmq';

/** Data allowed in Redis; never include email, names, justification or health data. */
export interface NotificationPayload {
  readonly type: 'request.created' | 'request.approved' | 'request.rejected' | 'loan.due_soon' | 'loan.overdue';
  readonly recipientUserId: string;
  readonly entityId: string;
  readonly locale: string;
}

/** Redis producer and post-commit workflow event adapter. */
@Injectable()
export class NotificationEventsService implements DomainEventPort {
  private readonly logger = new Logger(NotificationEventsService.name);

  /** Creates the notification event producer. */
  constructor(@InjectQueue('notifications') private readonly queue: Queue, private readonly contexts: DbContextService, private readonly audit: AuditService, private readonly config: ConfigService) {}

  /** Maps committed workflows to recipients using a system-scoped fresh lookup. */
  async dispatch(event: DomainEvent): Promise<void> {
    if (event.type !== 'request.created' && event.type !== 'request.approved' && event.type !== 'request.rejected') return;
    const requestId = event.ids.requestId;
    const organisationId = event.ids.organisationId;
    if (!requestId) return;
    await this.contexts.runAsSystem('notification.event.resolve', async (tx) => {
      const recipients = event.type === 'request.created'
        ? (organisationId ? await tx.organisationMember.findMany({ where: { organisationId }, select: { userId: true }, take: 100 }) : [])
        : await tx.deviceRequest.findUnique({ where: { id: requestId }, select: { userId: true } }).then((row) => row ? [{ userId: row.userId }] : []);
      const notificationType: NotificationPayload['type'] = event.type === 'request.created' ? 'request.created' : event.type === 'request.approved' ? 'request.approved' : 'request.rejected';
      for (const recipient of recipients) await this.enqueue({ type: notificationType, recipientUserId: recipient.userId, entityId: requestId, locale: 'en' });
    }, (tx, reason) => this.audit.writeSystemAction(tx, reason));
  }

  /** Enqueues only the invitation id; email and one-time token never enter Redis. */
  invitationCreated(invitationId: string): Promise<void> {
    void invitationId;
    this.logger.warn('Invitation notification has no Phase 1 channel');
    return Promise.resolve();
  }

  /** Enqueues only a tiny allow-listed object and degrades cleanly on Redis failure. */
  async enqueue(payload: NotificationPayload): Promise<boolean> {
    if (Buffer.byteLength(JSON.stringify(payload), 'utf8') > 1024) throw new Error('Notification payload exceeds size limit');
    try {
      const counts = await this.bounded(this.queue.getJobCounts('waiting', 'active', 'delayed', 'prioritized'));
      const depth = Object.values(counts).reduce((sum, count) => sum + count, 0);
      if (depth >= this.config.getOrThrow<number>('NOTIFICATION_QUEUE_MAX_DEPTH')) {
        this.logger.warn('Notification enqueue skipped at queue depth limit');
        return false;
      }
      await this.bounded(this.queue.add(payload.type, payload, {
        jobId: `${payload.type}-${createHash('sha256').update(`${payload.entityId}:${payload.recipientUserId}`).digest('hex')}`,
        attempts: 5, backoff: { type: 'exponential', delay: 1000 },
        removeOnComplete: { count: 1000, age: 86_400 }, removeOnFail: { count: 1000, age: 604_800 },
      }));
      return true;
    } catch {
      this.logger.error('Notification enqueue failed; committed business transaction remains successful');
      return false;
    }
  }

  private bounded<T>(operation: Promise<T>): Promise<T> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<T>((_, reject) => { timer = setTimeout(() => reject(new Error('Redis operation timed out')), 2000); });
    return Promise.race([operation, timeout]).finally(() => { if (timer) clearTimeout(timer); });
  }
}
