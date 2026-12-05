import { Global, Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigService } from '@nestjs/config';
import { AppConfigModule } from '../config/config.module.js';
import { NotificationEventsService } from './notification-events.service.js';
import { DOMAIN_EVENT_PORT } from '../common/events/domain-event.port.js';

function redisConnection(url: string): {
  host: string;
  port: number;
  username?: string;
  password?: string;
  db?: number;
  tls?: Record<string, never>;
  maxRetriesPerRequest: null;
} {
  const parsed = new URL(url);
  const database = parsed.pathname.slice(1);
  const db = database ? Number(database) : undefined;
  if (db !== undefined && (!Number.isInteger(db) || db < 0)) {
    throw new Error('REDIS_URL database path must be a non-negative integer');
  }
  return {
    host: parsed.hostname,
    port: Number(parsed.port || 6379),
    ...(parsed.username ? { username: decodeURIComponent(parsed.username) } : {}),
    ...(parsed.password ? { password: decodeURIComponent(parsed.password) } : {}),
    ...(db !== undefined ? { db } : {}),
    ...(parsed.protocol === 'rediss:' ? { tls: {} } : {}),
    maxRetriesPerRequest: null,
  };
}

/** Shared BullMQ producer configuration; processor is isolated to worker.module.ts. */
@Global()
@Module({
  imports: [
    BullModule.forRootAsync({
      imports: [AppConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: redisConnection(config.getOrThrow<string>('REDIS_URL')),
        prefix: 'accessloop',
      }),
    }),
    BullModule.registerQueue({ name: 'notifications' }),
  ],
  providers: [NotificationEventsService, { provide: DOMAIN_EVENT_PORT, useExisting: NotificationEventsService }],
  exports: [NotificationEventsService, DOMAIN_EVENT_PORT, BullModule],
})
export class NotificationsModule {}
