import { Inject, Injectable, Logger } from '@nestjs/common';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import { AuditService } from '../audit/audit.service.js';
import { DbContextService } from '../prisma/db-context.service.js';
import { NOTIFICATION_CHANNEL, type NotificationChannel } from './notification-channel.js';
import type { NotificationPayload } from './notification-events.service.js';

/** Worker-only processor. Recipient addresses are loaded immediately before delivery. */
@Processor('notifications', { concurrency: 5, limiter: { max: 30, duration: 60_000 }, stalledInterval: 30_000, maxStalledCount: 1 })
@Injectable()
export class NotificationProcessor extends WorkerHost {
  private readonly logger = new Logger(NotificationProcessor.name);
  constructor(private readonly contexts: DbContextService, private readonly audit: AuditService, @Inject(NOTIFICATION_CHANNEL) private readonly channel: NotificationChannel) { super(); }

  /** Rejects malformed or oversized Redis data before looking up the recipient. */
  async process(job: Job<NotificationPayload>): Promise<void> {
    if (Buffer.byteLength(JSON.stringify(job.data), 'utf8') > 1024 || !this.valid(job.data)) throw new Error('Invalid notification job payload');
    const address = await this.contexts.runAsSystem('notification.recipient.resolve', async (tx) => {
      const user = await tx.user.findFirst({ where: { id: job.data.recipientUserId, deletedAt: null, status: 'ACTIVE' }, select: { email: true } });
      return user?.email ?? null;
    }, (tx, reason) => this.audit.writeSystemAction(tx, reason));
    if (!address) { this.logger.warn('Notification skipped because recipient is unavailable'); return; }
    await this.channel.send({ type: job.data.type, address, entityId: job.data.entityId, locale: job.data.locale });
  }

  private valid(data: NotificationPayload): boolean {
    return !!data && ['request.created', 'request.approved', 'request.rejected', 'loan.due_soon', 'loan.overdue'].includes(data.type) && /^[0-9a-f-]{36}$/i.test(data.recipientUserId) && /^[0-9a-f-]{36}$/i.test(data.entityId) && /^[a-z]{2}(?:-[A-Z]{2})?$/.test(data.locale);
  }
}
