import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { AccessTokenService } from './access-token.service.js';
import { PasswordHasherService } from './password-hasher.service.js';
import {
  AuthThrottleGuard,
  JwtAuthGuard,
  PermissionGuard,
} from './auth.guards.js';

/** Authentication endpoints, token services, and deny-by-default guards. */
@Module({
  controllers: [AuthController],
  providers: [
    AuthService,
    AccessTokenService,
    PasswordHasherService,
    AuthThrottleGuard,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PermissionGuard },
  ],
  exports: [AuthService, AccessTokenService, PasswordHasherService],
})
export class AuthModule {}
