import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Headers,
  Req,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { CurrentPrincipal, RequirePermission } from '../auth/auth.metadata.js';
import type {
  AuthenticatedRequest,
  AuthPrincipal,
} from '../auth/auth.types.js';
import { CreateInspectionDto } from '../requests/requests.dto.js';
import { InspectionsService } from './inspections.service.js';
@Controller('devices/:id/inspections')
export class InspectionsController {
  constructor(private readonly inspections: InspectionsService) {}
  @Post() @RequirePermission('inspection:create') async create(
    @CurrentPrincipal() p: AuthPrincipal,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: CreateInspectionDto,
    @Headers('idempotency-key') key: string | undefined,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.inspections.create(
      p,
      id,
      dto,
      key,
      req.requestId,
    );
    res.status(result.statusCode);
    if (result.replayed) res.setHeader('Idempotency-Replayed', 'true');
    return result.body;
  }
}
