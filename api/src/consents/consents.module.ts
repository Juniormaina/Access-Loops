import { Module } from '@nestjs/common';
import { ConsentsController } from './consents.controller.js';
import { ConsentsService } from './consents.service.js';
/** Consent API module, with persistence bound to explicit user RLS context. */
@Module({ controllers: [ConsentsController], providers: [ConsentsService] })
export class ConsentsModule {}
