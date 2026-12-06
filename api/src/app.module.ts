import { Module } from '@nestjs/common';
import { createObserveModule } from '@nestjs/observe';
import { randomUUID } from 'node:crypto';
import { LoggerModule } from 'nestjs-pino';
import { AppConfigModule } from './config/config.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { CryptoModule } from './crypto/crypto.module.js';
import { AuditModule } from './audit/audit.module.js';
import { AuthModule } from './auth/auth.module.js';
import { CommonModule } from './common/common.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { OrganisationsModule } from './organisations/organisations.module.js';
import { DevicesModule } from './devices/devices.module.js';
import { CategoriesModule } from './categories/categories.module.js';
import { UsersModule } from './users/users.module.js';
import { RequestsModule } from './requests/requests.module.js';
import { LoansModule } from './loans/loans.module.js';
import { InspectionsModule } from './inspections/inspections.module.js';
import { ConsentsModule } from './consents/consents.module.js';
import { ErasureModule } from './erasure/erasure.module.js';
import { HealthModule } from './health/health.module.js';
import { IdempotencyModule } from './common/idempotency/idempotency.module.js';
import { REDACT_PATHS } from './common/logging/redaction.js';
import { ConfigService } from '@nestjs/config';
import type { IncomingMessage, ServerResponse } from 'node:http';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

function serializeRequest(request: IncomingMessage & { id?: string }): {
  id?: string;
  method?: string;
  url: string;
} {
  return {
    ...(request.id ? { id: request.id } : {}),
    method: request.method,
    url: (request.url ?? '/').split('?')[0] ?? '/',
  };
}

function serializeResponse(response: ServerResponse): { statusCode: number } {
  return { statusCode: response.statusCode };
}

@Module({
  imports: [
    AppConfigModule,
    LoggerModule.forRootAsync({
      imports: [AppConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        pinoHttp: {
          level: config.getOrThrow<string>('LOG_LEVEL'),
          redact: { paths: [...REDACT_PATHS], censor: '[REDACTED]' },
          genReqId: (req) => {
            const value = req.headers['x-request-id'];
            return typeof value === 'string' &&
              /^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/.test(value)
              ? value
              : randomUUID();
          },
          serializers: { req: serializeRequest, res: serializeResponse },
        },
      }),
    }),
    PrismaModule,
    CryptoModule,
    AuditModule,
    AuthModule,
    CommonModule,
    NotificationsModule,
    OrganisationsModule,
    DevicesModule,
    CategoriesModule,
    UsersModule,
    IdempotencyModule,
    RequestsModule,
    LoansModule,
    InspectionsModule,
    ConsentsModule,
    ErasureModule,
    HealthModule,
    ...(process.env.OBSERVE_APP_KEY && process.env.OBSERVE_APP_SECRET
      ? [
          ObserveModule.forRoot({
            appKey: process.env.OBSERVE_APP_KEY,
            appSecret: process.env.OBSERVE_APP_SECRET,
            serviceId: 'api',
          }),
        ]
      : []),
  ],
})
export class AppModule {}
