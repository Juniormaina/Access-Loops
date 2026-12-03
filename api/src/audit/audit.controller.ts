import { Controller, Get, Query, Req } from '@nestjs/common';
import { CurrentPrincipal, OrgRoles, PlatformRoles, RequirePermission } from '../auth/auth.metadata.js';
import type { AuthPrincipal, AuthenticatedRequest } from '../auth/auth.types.js';
import { AuditService } from './audit.service.js';

/** Read-only audit endpoints scoped to the authenticated tenant or platform. */
@Controller()
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  /** Lists audit events belonging to the caller's active organisation. */
  @Get('org/audit-logs')
  @OrgRoles('ORG_ADMIN')
  @RequirePermission('audit:read')
  organisation(@CurrentPrincipal() principal: AuthPrincipal, @Query() query: AuditQuery, @Req() request: AuthenticatedRequest) {
    return this.audit.list(principal, query, false, request.requestId);
  }

  /** Lists platform audit events for a database-verified platform admin. */
  @Get('admin/audit-logs')
  @PlatformRoles('ADMIN')
  @RequirePermission('audit:read')
  platform(@CurrentPrincipal() principal: AuthPrincipal, @Query() query: AuditQuery, @Req() request: AuthenticatedRequest) {
    return this.audit.list(principal, query, true, request.requestId);
  }

  /** Verifies a bounded platform chain range; organisation admins use their org id as chainKey. */
  @Get('admin/audit-logs/verify')
  @PlatformRoles('ADMIN')
  @RequirePermission('audit:read')
  verify(@CurrentPrincipal() principal: AuthPrincipal, @Query('chainKey') chainKey: string, @Query('fromSeq') fromSeq: string, @Query('limit') limit = '500') {
    return this.audit.verifyChain(principal, chainKey, fromSeq, Number(limit), true);
  }

  /** Verifies only the active organisation's hash chain in bounded ranges. */
  @Get('org/audit-logs/verify')
  @OrgRoles('ORG_ADMIN')
  @RequirePermission('audit:read')
  verifyOrganisation(@CurrentPrincipal() principal: AuthPrincipal, @Query('fromSeq') fromSeq: string, @Query('limit') limit = '500') {
    return this.audit.verifyChain(principal, principal.activeOrganisationId ?? '', fromSeq, Number(limit), false);
  }
}

/** Bounded audit list filters; values are validated in the service. */
export interface AuditQuery {
  readonly action?: string;
  readonly entityType?: string;
  readonly actor?: string;
  readonly from?: string;
  readonly to?: string;
  readonly cursor?: string;
  readonly limit?: string;
  readonly chainKey?: string;
}
