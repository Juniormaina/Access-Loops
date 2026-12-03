import { Module } from '@nestjs/common';
import { AppConfigModule } from '../config/config.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AuditModule } from '../audit/audit.module.js';
import { NotificationsModule } from './notifications.module.js';
import { NotificationProcessor } from './notification.processor.js';
import { EmailChannel, NOTIFICATION_CHANNEL } from './notification-channel.js';
import { JobsModule } from '../jobs/jobs.module.js';

/** Separate Nest application context for queue consumers. */
@Module({ imports: [AppConfigModule, PrismaModule, AuditModule, NotificationsModule, JobsModule], providers: [NotificationProcessor, EmailChannel, { provide: NOTIFICATION_CHANNEL, useExisting: EmailChannel }] })
export class NotificationsWorkerModule {}
