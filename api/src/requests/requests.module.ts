import { Module } from '@nestjs/common';
import { RequestsController } from './requests.controller.js';
import { RequestsService } from './requests.service.js';
import { WorkflowRepository } from './workflow.repository.js';
@Module({
  controllers: [RequestsController],
  providers: [
    RequestsService,
    WorkflowRepository,
  ],
})
export class RequestsModule {}
