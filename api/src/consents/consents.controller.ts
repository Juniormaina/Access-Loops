import { Body, Controller, Get, Param, Post, Req } from '@nestjs/common';
import { CurrentPrincipal, RequirePermission } from '../auth/auth.metadata.js';
import type { AuthPrincipal, AuthenticatedRequest } from '../auth/auth.types.js';
import { GrantConsentDto } from './consents.dto.js';
import { ConsentsService } from './consents.service.js';

/** Self-service, versioned consent API. */
@Controller('consents')
export class ConsentsController {
  constructor(private readonly consents: ConsentsService) {}
  /** Grants consent to the exact currently configured policy version. */
  @Post() @RequirePermission('consent:manage') grant(@CurrentPrincipal() p: AuthPrincipal, @Body() dto: GrantConsentDto, @Req() r: AuthenticatedRequest) { return this.consents.grant(p, dto, r.requestId); }
  /** Withdraws active consent for one purpose. */
  @Post(':purpose/withdraw') @RequirePermission('consent:manage') withdraw(@CurrentPrincipal() p: AuthPrincipal, @Param('purpose') purpose: string, @Req() r: AuthenticatedRequest) { return this.consents.withdraw(p, purpose, r.requestId); }
  /** Lists this user's grants and withdrawals. */
  @Get('me') @RequirePermission('consent:manage') list(@CurrentPrincipal() p: AuthPrincipal) { return this.consents.list(p); }
}
