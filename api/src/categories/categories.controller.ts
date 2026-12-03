import { Controller, Get } from '@nestjs/common';
import { CurrentPrincipal, RequirePermission } from '../auth/auth.metadata.js';
import type { AuthPrincipal } from '../auth/auth.types.js';
import { CategoriesService } from './categories.service.js';

@Controller('categories')
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}
  @Get() @RequirePermission('device:discover') list(@CurrentPrincipal() principal: AuthPrincipal) { return this.categories.list(principal); }
}
