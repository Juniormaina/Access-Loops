import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req } from '@nestjs/common';
import { CurrentPrincipal, RequirePermission } from '../auth/auth.metadata.js';
import type { AuthenticatedRequest, AuthPrincipal } from '../auth/auth.types.js';
import { CreateDeviceDto, DeviceQueryDto, UpdateDeviceDto } from './devices.dto.js';
import { DevicesService } from './devices.service.js';
@Controller()
export class DevicesController {
  constructor(private readonly devices: DevicesService) {}
  @Post('devices') @RequirePermission('device:create') create(@CurrentPrincipal() p: AuthPrincipal, @Body() dto: CreateDeviceDto, @Req() r: AuthenticatedRequest) { return this.devices.create(p, dto, r.requestId); }
  @Get('devices') @RequirePermission('device:discover') discover(@CurrentPrincipal() p: AuthPrincipal, @Query() query: DeviceQueryDto, @Query('limit') limit?: string, @Query('cursor') cursor?: string) { return this.devices.discover(p, query, limit, cursor); }
  @Get('devices/:id') @RequirePermission('device:discover') one(@CurrentPrincipal() p: AuthPrincipal, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string) { return this.devices.findOne(p, id); }
  @Get('org/devices') @RequirePermission('device:discover') inventory(@CurrentPrincipal() p: AuthPrincipal) { return this.devices.inventory(p); }
  @Patch('devices/:id') @RequirePermission('device:update') update(@CurrentPrincipal() p: AuthPrincipal, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Body() dto: UpdateDeviceDto, @Req() r: AuthenticatedRequest) { return this.devices.update(p, id, dto, r.requestId); }
  @Delete('devices/:id') @RequirePermission('device:retire') remove(@CurrentPrincipal() p: AuthPrincipal, @Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Req() r: AuthenticatedRequest) { return this.devices.remove(p, id, r.requestId); }
}
