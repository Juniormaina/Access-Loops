import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service.js';
import { DbContextService } from './db-context.service.js';

/** Exposes the single Prisma client and transaction context service. */
@Global()
@Module({
  providers: [PrismaService, DbContextService],
  exports: [DbContextService],
})
export class PrismaModule {}
