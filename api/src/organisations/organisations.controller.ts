import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { CurrentPrincipal, OptionalAuth, Public, RequirePermission } from '../auth/auth.metadata.js';
import type { AuthenticatedRequest, AuthPrincipal } from '../auth/auth.types.js';
import { AcceptInvitationDto, CreateInvitationDto, CreateOrganisationDto, UpdateMemberRoleDto, UpdateOrganisationDto, VerifyOrganisationDto } from './organisations.dto.js';
import { OrganisationsService } from './organisations.service.js';
@Controller()
export class OrganisationsController {
  constructor(private readonly service: OrganisationsService) {}
  @Post('organisations') @RequirePermission('org:create') create(@CurrentPrincipal() p: AuthPrincipal, @Body() d: CreateOrganisationDto, @Req() r: AuthenticatedRequest) { return this.service.create(p, d, r.requestId); }
  @Get('organisations') @Public() @OptionalAuth() list(@Req() r: AuthenticatedRequest, @Query('status') status?: string) { return this.service.list(r.principal, status); }
  @Get('organisations/:id') @Public() @OptionalAuth() one(@Param('id') id: string, @Req() r: AuthenticatedRequest) { return this.service.findOne(id, r.principal); }
  @Patch('organisations/:id') @RequirePermission('org:update') update(@CurrentPrincipal() p: AuthPrincipal, @Param('id') id: string, @Body() d: UpdateOrganisationDto, @Req() r: AuthenticatedRequest) { return this.service.update(p, id, d, r.requestId); }
  @Post('admin/organisations/:id/verification') @RequirePermission('org:verify') verify(@CurrentPrincipal() p: AuthPrincipal, @Param('id') id: string, @Body() d: VerifyOrganisationDto, @Req() r: AuthenticatedRequest) { return this.service.verify(p, id, d, r.requestId); }
  @Get('organisations/:id/members') @RequirePermission('member:read') members(@CurrentPrincipal() p: AuthPrincipal, @Param('id') id: string) { return this.service.members(p, id); }
  @Patch('organisations/:id/members/:memberId') @RequirePermission('member:manage') updateMember(@CurrentPrincipal() p: AuthPrincipal, @Param('id') id: string, @Param('memberId') memberId: string, @Body() d: UpdateMemberRoleDto, @Req() r: AuthenticatedRequest) { return this.service.updateMember(p, id, memberId, d, r.requestId); }
  @Delete('organisations/:id/members/:memberId') @RequirePermission('member:manage') removeMember(@CurrentPrincipal() p: AuthPrincipal, @Param('id') id: string, @Param('memberId') memberId: string, @Req() r: AuthenticatedRequest) { return this.service.removeMember(p, id, memberId, r.requestId); }
  @Post('organisations/:id/invitations') @RequirePermission('member:manage') invite(@CurrentPrincipal() p: AuthPrincipal, @Param('id') id: string, @Body() d: CreateInvitationDto, @Req() r: AuthenticatedRequest) { return this.service.invite(p, id, d, r.requestId); }
  @Post('organisations/invitations/accept') accept(@CurrentPrincipal() p: AuthPrincipal, @Body() d: AcceptInvitationDto, @Req() r: AuthenticatedRequest) { return this.service.acceptInvitation(p, d, r.requestId); }
  @Get('admin/organisations') @RequirePermission('org:list') async listAdmin(
    @CurrentPrincipal() p: AuthPrincipal,
    @Query('verificationStatus') verificationStatus?: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit = '50',
  ) {
    const lim = Number(limit);
    if (!Number.isInteger(lim) || lim < 1 || lim > 100) {
      throw new (await import('@nestjs/common')).BadRequestException('limit must be between 1 and 100');
    }
    if (cursor && (!/^[0-9a-f-]{36}$/i.test(cursor))) {
      throw new (await import('@nestjs/common')).BadRequestException('cursor must be a UUID');
    }
    return this.service.listAdmin(p, { verificationStatus, cursor, limit: lim });
  }
}
