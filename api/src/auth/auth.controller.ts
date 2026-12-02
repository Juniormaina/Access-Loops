import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service.js';
import { AuthThrottleGuard } from './auth.guards.js';
import { AuthThrottle, CurrentPrincipal, Public } from './auth.metadata.js';
import type {
  AuthenticatedRequest,
  AuthPrincipal,
  AuthResponse,
} from './auth.types.js';
import {
  ChangePasswordDto,
  ForgotPasswordDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  SwitchOrganisationDto,
} from './auth.dto.js';

/** HTTP-only adapter for the authentication use cases. */
@Controller('auth')
@UseGuards(AuthThrottleGuard)
export class AuthController {
  /** Creates the auth controller and cookie policy. */
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  /** Registers a user and sets a one-time-readable refresh cookie. */
  @Post('register')
  @Public()
  @AuthThrottle('register')
  async register(
    @Body() dto: RegisterDto,
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ): Promise<
    AuthResponse & { user: { id: string; email: string; fullName: string } }
  > {
    const result = await this.auth.register(dto, request.requestId);
    this.setRefreshCookie(response, result.refreshToken);
    const { refreshToken: _refreshToken, ...body } = result;
    void _refreshToken;
    return body;
  }

  /** Authenticates with the same public error for unknown, locked and bad accounts. */
  @Post('login')
  @Public()
  @AuthThrottle('login')
  async login(
    @Body() dto: LoginDto,
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ): Promise<
    AuthResponse & { user: { id: string; email: string; fullName: string } }
  > {
    const result = await this.auth.login(dto, request.requestId);
    this.setRefreshCookie(response, result.refreshToken);
    const { refreshToken: _refreshToken, ...body } = result;
    void _refreshToken;
    return body;
  }

  /** Rotates the refresh cookie after Origin and custom-header checks. */
  @Post('refresh')
  @Public()
  @AuthThrottle('refresh')
  async refresh(
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthResponse> {
    this.assertCsrf(request);
    const result = await this.auth.refresh(
      this.readRefreshCookie(request),
      request.requestId,
    );
    this.setRefreshCookie(response, result.refreshToken);
    const { refreshToken: _refreshToken, ...body } = result;
    void _refreshToken;
    return body;
  }

  /** Revokes the refresh-token family represented by the refresh cookie. */
  @Post('logout')
  @Public()
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    this.assertCsrf(request);
    await this.auth.logout(
      this.optionalRefreshCookie(request),
      request.requestId,
    );
    this.clearRefreshCookie(response);
  }

  /** Revokes all refresh sessions for the authenticated account. */
  @Post('logout-all')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logoutAll(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.auth.logoutAll(principal, request.requestId);
    this.clearRefreshCookie(response);
  }

  /** Changes the current password and clears all refresh sessions. */
  @Post('password/change')
  @HttpCode(HttpStatus.NO_CONTENT)
  @AuthThrottle('password')
  async changePassword(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() dto: ChangePasswordDto,
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.auth.changePassword(principal, dto, request.requestId);
    this.clearRefreshCookie(response);
  }

  /** Gives the same 202 response for every recovery address without issuing a token. */
  @Post('password/forgot')
  @Public()
  @HttpCode(HttpStatus.ACCEPTED)
  @AuthThrottle('password')
  forgotPassword(@Body() dto: ForgotPasswordDto): Promise<{ accepted: true }> {
    return this.auth.forgotPassword(dto);
  }

  /** Disabled recovery route; no recovery token issuer is configured in Phase 1. */
  @Post('password/reset')
  @Public()
  @AuthThrottle('password')
  resetPassword(@Body() dto: ResetPasswordDto): Promise<never> {
    return this.auth.resetPassword(dto);
  }

  /** Changes the access token's active organisation after membership validation. */
  @Post('switch-org')
  async switchOrganisation(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() dto: SwitchOrganisationDto,
    @Req() request: AuthenticatedRequest,
  ): Promise<AuthResponse> {
    return this.auth.switchOrganisation(principal, dto, request.requestId);
  }

  /** Returns a fresh user and membership snapshot. */
  @Get('me')
  me(
    @CurrentPrincipal() principal: AuthPrincipal,
  ): ReturnType<AuthService['me']> {
    return this.auth.me(principal);
  }

  private setRefreshCookie(response: Response, value: string): void {
    response.cookie(this.auth.cookieName(), value, {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/api/v1/auth',
      maxAge: this.config.getOrThrow<number>('JWT_REFRESH_TTL_SECONDS') * 1000,
    });
  }

  private clearRefreshCookie(response: Response): void {
    response.clearCookie(this.auth.cookieName(), {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/api/v1/auth',
    });
  }

  private readRefreshCookie(request: Request): string {
    const value = this.optionalRefreshCookie(request);
    if (!value) throw new ForbiddenException('Refresh cookie is missing.');
    return value;
  }

  private optionalRefreshCookie(request: Request): string | undefined {
    const header = request.headers.cookie;
    if (!header) return undefined;
    for (const item of header.split(';')) {
      const [name, ...parts] = item.trim().split('=');
      if (name === this.auth.cookieName()) {
        try {
          return decodeURIComponent(parts.join('='));
        } catch {
          return undefined;
        }
      }
    }
    return undefined;
  }

  private assertCsrf(request: Request): void {
    const origin = request.headers.origin;
    const customHeader = request.headers['x-accessloop-csrf'];
    const origins = this.config.getOrThrow<string[]>('CORS_ORIGINS');
    if (
      typeof origin !== 'string' ||
      !origins.includes(origin) ||
      customHeader !== '1'
    ) {
      throw new ForbiddenException('CSRF validation failed.');
    }
  }
}
