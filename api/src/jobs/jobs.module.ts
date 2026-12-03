import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigService } from '@nestjs/config';
import { AppConfigModule } from '../config/config.module.js';
import { AuditModule } from '../audit/audit.module.js';
import { CryptoModule } from '../crypto/crypto.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { ChainHeadExportService } from './chain-head-export.service.js';
import { CHAIN_HEAD_SINK } from './chain-head-sink.js';
import { FileChainHeadSink } from './file-chain-head.sink.js';
import { S3ChainHeadSink } from './s3-chain-head.sink.js';
import { JobsProcessor } from './jobs.processor.js';
import { JobsScheduler } from './jobs.scheduler.js';
/** Worker-side queue consumers and scheduled maintenance. */
@Module({ imports: [AppConfigModule, PrismaModule, AuditModule, CryptoModule, NotificationsModule, BullModule.registerQueue({ name: 'maintenance' })], providers: [JobsProcessor, JobsScheduler, ChainHeadExportService, FileChainHeadSink, S3ChainHeadSink, { provide: CHAIN_HEAD_SINK, inject: [ConfigService, FileChainHeadSink, S3ChainHeadSink], useFactory: (config: ConfigService, file: FileChainHeadSink, s3: S3ChainHeadSink) => config.getOrThrow<string>('CHAIN_HEAD_SINK') === 's3' ? s3 : file }], exports: [ChainHeadExportService] })
export class JobsModule {}
