import {
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { CurrentPrincipal, RequirePermission } from '../auth/auth.metadata.js';
import { DomainException } from '../common/errors/domain.exception.js';
import type {
  AuthenticatedRequest,
  AuthPrincipal,
} from '../auth/auth.types.js';
import { LoansService } from './loans.service.js';
@Controller()
export class LoansController {
  constructor(private readonly loans: LoansService) {}
  @Get('loans') @RequirePermission('loan:read-own') list(
    @CurrentPrincipal() p: AuthPrincipal,
    @Query('limit') limit?: string,
    @Query('cursor') cursor?: string,
  ) {
    return this.loans.listOwn(p, limit, cursor);
  }
  @Get('org/loans') @RequirePermission('loan:read-org') listOrg(
    @CurrentPrincipal() p: AuthPrincipal,
    @Query('overdue') overdue?: string,
    @Query('limit') limit?: string,
    @Query('cursor') cursor?: string,
  ) {
    if (overdue !== undefined && overdue !== 'true' && overdue !== 'false')
      throw new DomainException(
        'VALIDATION_ERROR',
        'overdue must be true or false.',
        400,
      );
    return this.loans.listOrganisation(p, overdue === 'true', limit, cursor);
  }
  @Post('loans/:id/handover')
  @RequirePermission('loan:handover')
  async handover(
    @CurrentPrincipal() p: AuthPrincipal,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Headers('idempotency-key') key: string | undefined,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.reply(
      res,
      await this.loans.transition(p, id, 'HANDOVER', key, req.requestId),
    );
  }
  @Post('loans/:id/return') @RequirePermission('loan:return') async returnLoan(
    @CurrentPrincipal() p: AuthPrincipal,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Headers('idempotency-key') key: string | undefined,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.reply(
      res,
      await this.loans.transition(p, id, 'RETURN', key, req.requestId),
    );
  }
  @Post('loans/:id/cancel') @RequirePermission('loan:cancel') async cancel(
    @CurrentPrincipal() p: AuthPrincipal,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Headers('idempotency-key') key: string | undefined,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.reply(
      res,
      await this.loans.transition(p, id, 'CANCEL', key, req.requestId),
    );
  }
  private reply(
    res: Response,
    result: { statusCode: number; body: unknown; replayed: boolean },
  ) {
    res.status(result.statusCode);
    if (result.replayed) res.setHeader('Idempotency-Replayed', 'true');
    return result.body;
  }
}
