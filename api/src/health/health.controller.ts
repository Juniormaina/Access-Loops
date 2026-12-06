import { Controller, Get } from '@nestjs/common';
import { Public } from '../auth/auth.metadata.js';

@Controller('health')
export class HealthController {
  @Get()
  @Public()
  check(): { status: string } {
    return { status: 'ok' };
  }
}
