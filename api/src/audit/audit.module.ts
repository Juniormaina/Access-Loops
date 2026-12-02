import { Global, Module } from '@nestjs/common';
import { AuditService } from './audit.service.js';

/** Exposes audit writes to services while keeping audit reads out of scope. */
@Global()
@Module({ providers: [AuditService], exports: [AuditService] })
export class AuditModule {}
