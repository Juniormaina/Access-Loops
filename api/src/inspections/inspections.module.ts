import { Module } from '@nestjs/common';
import { InspectionsController } from './inspections.controller.js';
import { InspectionsService } from './inspections.service.js';
import { WorkflowRepository } from '../requests/workflow.repository.js';
@Module({
  controllers: [InspectionsController],
  providers: [
    InspectionsService,
    WorkflowRepository,
  ],
})
export class InspectionsModule {}
