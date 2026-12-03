import { Global, Module } from '@nestjs/common';
import { ErasureService } from './erasure.service.js';
/** Controlled erasure service module; does not use DATABASE_URL or DIRECT_URL. */
@Global()
@Module({ providers: [ErasureService], exports: [ErasureService] })
export class ErasureModule {}
