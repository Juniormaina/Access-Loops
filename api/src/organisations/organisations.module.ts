import { Module } from '@nestjs/common';
import { OrganisationsController } from './organisations.controller.js';
import { OrganisationsRepository } from './organisations.repository.js';
import { OrganisationsService } from './organisations.service.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
@Module({ imports: [NotificationsModule], controllers: [OrganisationsController], providers: [OrganisationsRepository, OrganisationsService] }) export class OrganisationsModule {}
