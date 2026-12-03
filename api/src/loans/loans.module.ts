import { Module } from '@nestjs/common';
import { LoansController } from './loans.controller.js';
import { LoansService } from './loans.service.js';
import { WorkflowRepository } from '../requests/workflow.repository.js';
@Module({
  controllers: [LoansController],
  providers: [
    LoansService,
    WorkflowRepository,
  ],
})
export class LoansModule {}
