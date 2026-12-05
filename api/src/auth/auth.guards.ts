import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { createHash } from 'node:crypto';
import { decodeProtectedHeader, jwtVerify } from 'jose';
import { DbContextService } from '../prisma/db-context.service.js';
import { RedisRateLimitService } from '../common/logging/redis-rate-limit.service.js';
import {
  AUTH_THROTTLE_KEY,
  IS_PUBLIC_KEY,
  ORG_ROLES_KEY,
  OPTIONAL_AUTH_KEY,
  PLATFORM_ROLES_KEY,
  REQUIRED_PERMISSION_KEY,
} from './auth.metadata.js';
import { permissionsFor, type Permission } from './permissions.js';
import type {
  AccessClaims,
  AuthenticatedRequest,
  AuthPrincipal,
} from './auth.types.js';

/** Verifies bearer JWTs and reloads authorization state from PostgreSQL. */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  /** Creates the deny-by-default access-token guard. */
  constructor(
    private readonly reflector: Reflector,
    private readonly config: ConfigService,
    private readonly contexts: DbContextService,
  ) {}

  /** Rejects anonymous/invalid requests and attaches an immutable principal. */
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const optionalAuth = this.reflector.getAllAndOverride<boolean>(
      OPTIONAL_AUTH_KEY,
      [context.getHandler(), context.getClass()],
    );
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const header = request.headers.authorization;
    if (typeof header !== 'string' || !header.startsWith('Bearer ')) {
      if (isPublic && optionalAuth && header === undefined) return true;
      if (isPublic && !optionalAuth) return true;
      throw new UnauthorizedException('Authentication required.');
    }
    const token = header.slice(7).trim();
    if (!token || token.length > 8192)
      throw new UnauthorizedException('Authentication required.');
    let claims: AccessClaims;
    try {
      const protectedHeader = decodeProtectedHeader(token);
      if (
        protectedHeader.alg !== 'HS256' ||
        protectedHeader.typ !== 'JWT' ||
        Object.keys(protectedHeader).some(
          (name) => !['alg', 'typ', 'kid'].includes(name),
        )
      ) {
        throw new Error('Invalid JWT header');
      }
      const key = this.keyForKid(protectedHeader.kid);
      const verified = await jwtVerify(token, key, {
        algorithms: ['HS256'],
        issuer: this.config.getOrThrow<string>('JWT_ISSUER'),
        audience: this.config.getOrThrow<string>('JWT_AUDIENCE'),
        requiredClaims: ['sub', 'activeOrgId', 'sid', 'iat', 'exp', 'jti'],
        maxTokenAge: this.config.getOrThrow<number>('JWT_ACCESS_TTL_SECONDS'),
      });
      const payload = verified.payload;
      const accepted = new Set([
        'sub',
        'activeOrgId',
        'sid',
        'iat',
        'exp',
        'jti',
        'iss',
        'aud',
      ]);
      if (Object.keys(payload).some((name) => !accepted.has(name))) {
        throw new Error('Unexpected JWT claim');
      }
      if (
        typeof payload.sub !== 'string' ||
        typeof payload.sid !== 'string' ||
        typeof payload.jti !== 'string' ||
        !isUuid(payload.sub) ||
        !isUuid(payload.sid) ||
        (payload.activeOrgId !== null &&
          (typeof payload.activeOrgId !== 'string' ||
            !isUuid(payload.activeOrgId)))
      ) {
        throw new Error('Invalid JWT claims');
      }
      claims = payload as unknown as AccessClaims;
    } catch {
      throw new UnauthorizedException('Authentication required.');
    }

    const snapshot = await this.contexts.runAsUser(
      claims.sub,
      claims.activeOrgId ?? undefined,
      async (tx) => {
        const user = await tx.user.findUnique({
          where: { id: claims.sub },
          select: {
            id: true,
            status: true,
            platformRole: true,
            deletedAt: true,
            memberships: {
              where: {
                ...(claims.activeOrgId
                  ? { organisationId: claims.activeOrgId }
                  : {}),
              },
              select: {
                role: true,
                organisationId: true,
              },
              take: 1,
            },
          },
        });
        const activeSession = await tx.refreshToken.findFirst({
          where: {
            userId: claims.sub,
            familyId: claims.sid,
            revokedAt: null,
            expiresAt: { gt: new Date() },
          },
          select: { id: true },
        });
        let activeOrgDeleted = false;
        if (claims.activeOrgId && user?.memberships?.[0]) {
          const org = await tx.organisation.findUnique({
            where: { id: claims.activeOrgId },
            select: { deletedAt: true },
          });
          activeOrgDeleted = !org || !!org.deletedAt;
        }
        return { user, activeSession, activeOrgDeleted };
      },
      request.requestId,
    );
    if (
      !snapshot.user ||
      !snapshot.activeSession ||
      snapshot.user.status !== 'ACTIVE' ||
      snapshot.user.deletedAt
    ) {
      throw new UnauthorizedException('Authentication required.');
    }
    const membership = snapshot.user.memberships[0];
    if (claims.activeOrgId && (snapshot.activeOrgDeleted || !membership)) {
      throw new UnauthorizedException('Authentication required.');
    }
    const principal: AuthPrincipal = Object.freeze({
      userId: snapshot.user.id,
      activeOrganisationId: claims.activeOrgId,
      sessionFamilyId: claims.sid,
      platformRole: snapshot.user.platformRole,
      organisationRole: membership?.role ?? null,
      permissions: Object.freeze([
        ...permissionsFor(snapshot.user.platformRole, membership?.role ?? null),
      ]),
    });
    request.principal = principal;
    return true;
  }

  private keyForKid(kid: string | undefined): Uint8Array {
    const currentKid = this.config.getOrThrow<string>('JWT_ACCESS_KEY_ID');
    if (kid === currentKid) {
      return Buffer.from(
        this.config.getOrThrow<string>('JWT_ACCESS_KEY_BASE64'),
        'base64',
      );
    }
    const previousKid = this.config.get<string>('JWT_ACCESS_PREVIOUS_KEY_ID');
    const previousKey = this.config.get<string>(
      'JWT_ACCESS_PREVIOUS_KEY_BASE64',
    );
    if (kid && kid === previousKid && previousKey) {
      return Buffer.from(previousKey, 'base64');
    }
    throw new Error('Unknown JWT key id');
  }
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}

/** Enforces metadata-driven permissions and optional role requirements. */
@Injectable()
export class PermissionGuard implements CanActivate {
  /** Creates the central permission-matrix guard. */
  constructor(private readonly reflector: Reflector) {}

  /** Allows unannotated authenticated endpoints and enforces declared rules. */
  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Permission>(
      REQUIRED_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );
    const platformRoles = this.reflector.getAllAndOverride<
      Array<'USER' | 'ADMIN'>
    >(PLATFORM_ROLES_KEY, [context.getHandler(), context.getClass()]);
    const orgRoles = this.reflector.getAllAndOverride<
      Array<'ORG_ADMIN' | 'ORG_STAFF'>
    >(ORG_ROLES_KEY, [context.getHandler(), context.getClass()]);
    if (!required && !platformRoles && !orgRoles) return true;
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const principal = request.principal;
    if (!principal) throw new UnauthorizedException('Authentication required.');
    if (required && !principal.permissions.includes(required)) {
      throw new ForbiddenException('Permission denied.');
    }
    if (platformRoles && !platformRoles.includes(principal.platformRole)) {
      throw new ForbiddenException('Permission denied.');
    }
    if (
      orgRoles &&
      (!principal.organisationRole ||
        !orgRoles.includes(principal.organisationRole))
    ) {
      throw new ForbiddenException('Permission denied.');
    }
    return true;
  }
}

/** Enforces auth-route rate limits keyed by trusted IP and login-email hash. */
@Injectable()
export class AuthThrottleGuard implements CanActivate {
  /** Creates the per-route throttling guard. */
  constructor(
    private readonly reflector: Reflector,
    private readonly limiter: RedisRateLimitService,
  ) {}

  /** Charges the request against the route-specific shared Redis limit. */
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const name = this.reflector.getAllAndOverride<
      'login' | 'register' | 'refresh' | 'password'
    >(AUTH_THROTTLE_KEY, [context.getHandler(), context.getClass()]);
    if (!name) return true;
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const ip = request.ip || request.socket.remoteAddress || 'unknown';
    const limits = {
      login: [10, 900],
      register: [5, 3600],
      refresh: [30, 60],
      password: [5, 3600],
    } as const;
    const [points, duration] = limits[name];
    await this.limiter.consumeAuth(
      name === 'login' ? 'login-ip' : name,
      ip,
      points,
      duration,
    );
    if (name === 'login') {
      const body = request.body as { email?: unknown } | undefined;
      if (typeof body?.email === 'string') {
        const normalized = body.email.trim().toLowerCase();
        const hash = createHash('sha256').update(normalized).digest('hex');
        await this.limiter.consumeAuth('login-email', hash, 5, 900);
      }
    }
    return true;
  }
}
