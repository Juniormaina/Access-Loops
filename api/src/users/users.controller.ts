import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { CurrentPrincipal, RequirePermission } from '../auth/auth.metadata.js';
import type {
  AuthenticatedRequest,
  AuthPrincipal,
} from '../auth/auth.types.js';
import {
  GrantHealthDataConsentDto,
  UpdateMyProfileDto,
  UpdateUserStatusDto,
} from './users.dto.js';
import { UsersService } from './users.service.js';
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}
  @Get('me') @RequirePermission('user:read-own') me(
    @CurrentPrincipal() p: AuthPrincipal,
  ) {
    return this.users.me(p);
  }
  @Patch('me') @RequirePermission('user:update-own') update(
    @CurrentPrincipal() p: AuthPrincipal,
    @Body() d: UpdateMyProfileDto,
    @Req() r: AuthenticatedRequest,
  ) {
    return this.users.updateMe(p, d, r.requestId);
  }
  @Delete('me') @RequirePermission('user:delete-own') remove(
    @CurrentPrincipal() p: AuthPrincipal,
    @Req() r: AuthenticatedRequest,
  ) {
    return this.users.deleteMe(p, r.requestId);
  }
  @Get('me/export') @RequirePermission('user:export-own') export(
    @CurrentPrincipal() p: AuthPrincipal,
  ) {
    return this.users.exportMe(p);
  }
  @Post('me/consents/health-data-processing')
  @RequirePermission('consent:manage')
  grantHealthDataConsent(
    @CurrentPrincipal() p: AuthPrincipal,
    @Body() d: GrantHealthDataConsentDto,
    @Req() r: AuthenticatedRequest,
  ) {
    return this.users.grantHealthDataConsent(p, d, r.requestId);
  }
  @Delete('me/consents/health-data-processing')
  @RequirePermission('consent:manage')
  withdrawHealthDataConsent(
    @CurrentPrincipal() p: AuthPrincipal,
    @Req() r: AuthenticatedRequest,
  ) {
    return this.users.withdrawHealthDataConsent(p, r.requestId);
  }
  @Patch('admin/:id/status') @RequirePermission('user:suspend') status(
    @CurrentPrincipal() p: AuthPrincipal,
    @Param('id') id: string,
    @Body() d: UpdateUserStatusDto,
    @Req() r: AuthenticatedRequest,
  ) {
    return this.users.setStatus(p, id, d, r.requestId);
  }
}
