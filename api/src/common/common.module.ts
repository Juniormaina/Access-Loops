import { Global, Module } from '@nestjs/common';
import { RedisRateLimitService } from './logging/redis-rate-limit.service.js';
import { ApiExceptionFilter } from './filters/api-exception.filter.js';
import { BigIntJsonInterceptor } from './serialization/bigint-json.interceptor.js';
import { ResponseSerializerInterceptor } from './serialization/response-serializer.interceptor.js';
import { RequestTimeoutInterceptor } from './interceptors/request-timeout.interceptor.js';
import { AuditReadInterceptor } from './interceptors/audit-read.interceptor.js';
import { ConsentGuard } from './guards/consent.guard.js';

/** Shared request, error, rate-limit, and response infrastructure. */
@Global()
@Module({
  providers: [
    RedisRateLimitService,
    ApiExceptionFilter,
    BigIntJsonInterceptor,
    ResponseSerializerInterceptor,
    RequestTimeoutInterceptor,
    AuditReadInterceptor,
    ConsentGuard,
  ],
  exports: [
    RedisRateLimitService,
    ApiExceptionFilter,
    BigIntJsonInterceptor,
    ResponseSerializerInterceptor,
    RequestTimeoutInterceptor,
    AuditReadInterceptor,
    ConsentGuard,
  ],
})
export class CommonModule {}
