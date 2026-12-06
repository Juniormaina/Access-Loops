import 'reflect-metadata';
import { json, urlencoded } from 'express';
import helmet from 'helmet';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module.js';
import { redactSecrets } from './common/redact-secrets.js';
import { ApiExceptionFilter } from './common/filters/api-exception.filter.js';
import { BigIntJsonInterceptor } from './common/serialization/bigint-json.interceptor.js';
import { RedisRateLimitService } from './common/logging/redis-rate-limit.service.js';
import { requestIdMiddleware } from './common/context/request-id.middleware.js';
import { ResponseSerializerInterceptor } from './common/serialization/response-serializer.interceptor.js';
import { RequestTimeoutInterceptor } from './common/interceptors/request-timeout.interceptor.js';
import { bodyParserErrorMiddleware } from './common/filters/body-parser-error.middleware.js';

/** Boots the API with validated configuration and bounded HTTP resources. */
async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, {
    bodyParser: false,
    bufferLogs: true,
  });
  const config = app.get(ConfigService);
  app.useLogger(app.get(Logger));
  app.enableShutdownHooks();
  app.setGlobalPrefix('api/v1');
  const adapter = app
    .getHttpAdapter()
    .getInstance() as import('express').Express;
  adapter.disable('x-powered-by');
  adapter.set('trust proxy', config.getOrThrow<number>('TRUST_PROXY_HOPS'));
  app.use(requestIdMiddleware);
  app.use(
    helmet({
      contentSecurityPolicy: false,
      hsts:
        config.get<string>('NODE_ENV') === 'production'
          ? { maxAge: 31_536_000, includeSubDomains: true }
          : false,
    }),
  );
  const bodyLimit = config.getOrThrow<number>('BODY_LIMIT');
  app.use(json({ limit: bodyLimit, strict: true }));
  app.use(
    urlencoded({ limit: bodyLimit, extended: false, parameterLimit: 100 }),
  );
  app.use(bodyParserErrorMiddleware);
  const rateLimiter = app.get(RedisRateLimitService);
  app.use(rateLimiter.middleware.bind(rateLimiter));
  app.enableCors({
    origin: config.getOrThrow<string[]>('CORS_ORIGINS'),
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'Idempotency-Key',
      'X-Request-Id',
      'X-AccessLoop-CSRF',
    ],
    exposedHeaders: ['X-Request-Id'],
    credentials: true,
    maxAge: 600,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
      exceptionFactory: (errors) =>
        new BadRequestException({
          code: 'VALIDATION_ERROR',
          fields: errors.slice(0, 10).map((error) => ({
            field: error.property,
            constraints: Object.keys(error.constraints ?? {}).slice(0, 5),
          })),
        }),
    }),
  );
  app.useGlobalFilters(app.get(ApiExceptionFilter));
  app.useGlobalInterceptors(
    app.get(RequestTimeoutInterceptor),
    app.get(BigIntJsonInterceptor),
    app.get(ResponseSerializerInterceptor),
  );
  await app.init();
  const server = app.getHttpServer() as import('node:http').Server;
  const timeout = config.getOrThrow<number>('REQUEST_TIMEOUT_MS');
  server.requestTimeout = timeout;
  server.setTimeout(timeout, (socket) => socket.destroy());
  server.keepAliveTimeout = 5_000;
  server.headersTimeout = Math.max(6_000, server.keepAliveTimeout + 1_000);
  await app.listen(config.getOrThrow<number>('PORT'), '0.0.0.0');
  const fatal = (kind: string, reason: unknown): void => {
    app.get(Logger).error(
      {
        errorName: reason instanceof Error ? reason.name : 'UnknownError',
        kind,
      },
      'Fatal process error',
    );
    void app.close().finally(() => process.exit(1));
  };
  process.once('unhandledRejection', (reason: unknown) =>
    fatal('unhandledRejection', reason),
  );
  process.once('uncaughtException', (error: Error) =>
    fatal('uncaughtException', error),
  );
}

void bootstrap().catch((error: unknown) => {
  const name = error instanceof Error ? error.name : 'UnknownError';
  const message = error instanceof Error ? error.message : String(error);
  const stack = error instanceof Error ? (error.stack ?? '') : '';
  const redactedMessage = redactSecrets(message);
  const redactedStack = redactSecrets(stack);
  process.stderr.write(
    `Application startup failed (${name}): ${redactedMessage}\n${redactedStack}\n`,
  );
  process.exitCode = 1;
});
