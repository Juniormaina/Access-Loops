import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  Res,
  UseInterceptors,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { CurrentPrincipal, RequirePermission } from '../auth/auth.metadata.js';
import type {
  AuthenticatedRequest,
  AuthPrincipal,
} from '../auth/auth.types.js';
import {
  DecideRequestDto,
  CreateRequestDto,
  RequestListDto,
} from './requests.dto.js';
import { RequestsService } from './requests.service.js';
import { AuditRead } from '../common/decorators/audit-read.decorator.js';
import { RequiresConsent } from '../common/decorators/requires-consent.decorator.js';
import { AuditReadInterceptor } from '../common/interceptors/audit-read.interceptor.js';
import { ConsentGuard } from '../common/guards/consent.guard.js';

/** HTTP adapter for beneficiary and organisation request workflows. */
@Controller()
export class RequestsController {
  constructor(private readonly requests: RequestsService) {}
  @Post('requests') @RequirePermission('request:create') @RequiresConsent('HEALTH_DATA_PROCESSING') @UseGuards(ConsentGuard) async create(
    @CurrentPrincipal() p: AuthPrincipal,
    @Body() dto: CreateRequestDto,
    @Headers('idempotency-key') key: string | undefined,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.requests.create(p, dto, key, req.requestId);
    return this.reply(res, result);
  }
  @Get('requests') @RequirePermission('request:read-own') list(
    @CurrentPrincipal() p: AuthPrincipal,
    @Query('limit') limit?: string,
    @Query('cursor') cursor?: string,
  ) {
    return this.requests.listOwn(p, limit, cursor);
  }
  @Get('org/requests') @RequirePermission('request:read-org') listOrganisation(
    @CurrentPrincipal() p: AuthPrincipal,
    @Query() filters: RequestListDto,
    @Query('limit') limit?: string,
    @Query('cursor') cursor?: string,
  ) {
    return this.requests.listOrganisation(p, filters.status, limit, cursor);
  }
  @Get('requests/:id') @RequirePermission('request:read-own') @AuditRead('request.justification.read') @UseInterceptors(AuditReadInterceptor) one(
    @CurrentPrincipal() p: AuthPrincipal,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.requests.findOne(p, id, req.requestId);
  }
  @Post('requests/:id/cancel')
  @RequirePermission('request:read-own')
  async cancel(
    @CurrentPrincipal() p: AuthPrincipal,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Headers('idempotency-key') key: string | undefined,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.reply(
      res,
      await this.requests.cancel(p, id, key, req.requestId),
    );
  }
  @Post('requests/:id/approve')
  @RequirePermission('request:decide')
  async approve(
    @CurrentPrincipal() p: AuthPrincipal,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: DecideRequestDto,
    @Headers('idempotency-key') key: string | undefined,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.reply(
      res,
      await this.requests.decide(p, id, 'APPROVE', dto, key, req.requestId),
    );
  }
  @Post('requests/:id/reject')
  @RequirePermission('request:decide')
  async reject(
    @CurrentPrincipal() p: AuthPrincipal,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: DecideRequestDto,
    @Headers('idempotency-key') key: string | undefined,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.reply(
      res,
      await this.requests.decide(p, id, 'REJECT', dto, key, req.requestId),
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
