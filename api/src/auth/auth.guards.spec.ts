import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { jest } from '@jest/globals';
import { SignJWT } from 'jose';
import { AuthThrottleGuard, JwtAuthGuard } from './auth.guards.js';
import { DbContextService } from '../prisma/db-context.service.js';
import { RedisRateLimitService } from '../common/logging/redis-rate-limit.service.js';

const userId = '00000000-0000-4000-8000-000000000001';
const familyId = '00000000-0000-4000-8000-000000000002';
const secret = Buffer.alloc(32, 9);

describe('JwtAuthGuard', () => {
  function setup(
    user: Record<string, unknown> | null = {
      id: userId,
      status: 'ACTIVE',
      platformRole: 'USER',
      deletedAt: null,
      memberships: [],
    },
    liveSession = true,
  ) {
    const reflector = {
      getAllAndOverride: jest.fn(() => false),
    };
    const config = {
      getOrThrow: (key: string) =>
        ({
          JWT_ACCESS_KEY_ID: 'current',
          JWT_ACCESS_KEY_BASE64: secret.toString('base64'),
          JWT_ISSUER: 'https://api.test',
          JWT_AUDIENCE: 'accessloop-api',
          JWT_ACCESS_TTL_SECONDS: 900,
        })[key],
      get: () => undefined,
    } as unknown as ConfigService;
    const contexts = {
      runAsUser: async (
        _user: string,
        _org: string | undefined,
        callback: (tx: unknown) => Promise<unknown>,
      ) =>
        callback({
          user: { findUnique: () => Promise.resolve(user) },
          refreshToken: {
            findFirst: () =>
              Promise.resolve(liveSession ? { id: 'token' } : null),
          },
        }),
    } as unknown as DbContextService;
    const guard = new JwtAuthGuard(reflector as never, config, contexts);
    const request: {
      headers: Record<string, string>;
      requestId: string;
      principal?: unknown;
    } = {
      headers: {},
      requestId: 'request-1',
    };
    const context = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({ getRequest: () => request }),
    } as never;
    return { guard, context, request };
  }

  async function token(
    overrides: {
      audience?: string;
      issuer?: string;
      expiration?: number;
      extraClaim?: boolean;
    } = {},
  ): Promise<string> {
    const builder = new SignJWT({
      activeOrgId: null,
      sid: familyId,
      ...(overrides.extraClaim ? { platformRole: 'ADMIN' } : {}),
    })
      .setProtectedHeader({ alg: 'HS256', kid: 'current', typ: 'JWT' })
      .setSubject(userId)
      .setIssuer(overrides.issuer ?? 'https://api.test')
      .setAudience(overrides.audience ?? 'accessloop-api')
      .setIssuedAt()
      .setJti('jti-1')
      .setExpirationTime(overrides.expiration ?? '5m');
    return builder.sign(secret);
  }

  it('loads roles from PostgreSQL and ignores token role escalation claims', async () => {
    const { guard, context, request } = setup();
    const jwt = await token();
    request.headers['authorization'] = `Bearer ${jwt}`;
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.principal).toMatchObject({
      userId,
      platformRole: 'USER',
      organisationRole: null,
    });
  });

  it.each([
    ['wrong issuer', { issuer: 'https://wrong.test' }],
    ['wrong audience', { audience: 'another-api' }],
    ['expired token', { expiration: '-1s' }],
    ['extra role claim', { extraClaim: true }],
  ])('rejects %s', async (_name, options) => {
    const { guard, context, request } = setup();
    request.headers['authorization'] = `Bearer ${await token(options)}`;
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects suspended users and revoked session families mid-session', async () => {
    const suspended = setup({
      id: userId,
      status: 'SUSPENDED',
      platformRole: 'USER',
      deletedAt: null,
      memberships: [],
    });
    suspended.request.headers['authorization'] = `Bearer ${await token()}`;
    await expect(
      suspended.guard.canActivate(suspended.context),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    const revoked = setup(undefined, false);
    revoked.request.headers['authorization'] = `Bearer ${await token()}`;
    await expect(
      revoked.guard.canActivate(revoked.context),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a tampered signature', async () => {
    const { guard, context, request } = setup();
    const original = await token();
    const [header, payload, signature] = original.split('.');
    const changedSignature = `${signature?.startsWith('a') ? 'b' : 'a'}${signature?.slice(1) ?? ''}`;
    request.headers['authorization'] =
      `Bearer ${header}.${payload}.${changedSignature}`;
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects alg none before signature verification', async () => {
    const { guard, context, request } = setup();
    const payload = Buffer.from(
      JSON.stringify({
        sub: userId,
        activeOrgId: null,
        sid: familyId,
        iss: 'https://api.test',
        aud: 'accessloop-api',
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 300,
        jti: 'forged',
      }),
    ).toString('base64url');
    request.headers['authorization'] =
      `Bearer ${Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT', kid: 'current' })).toString('base64url')}.${payload}.`;
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});

describe('AuthThrottleGuard', () => {
  it('limits login by trusted IP and a one-way email hash', async () => {
    const limiter = { consumeAuth: jest.fn(() => Promise.resolve()) };
    const reflector = { getAllAndOverride: jest.fn(() => 'login') };
    const guard = new AuthThrottleGuard(
      reflector as never,
      limiter as unknown as RedisRateLimitService,
    );
    const request = {
      ip: '203.0.113.8',
      socket: { remoteAddress: '127.0.0.1' },
      body: { email: ' Person@Example.Test ' },
    };
    const context = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({ getRequest: () => request }),
    } as never;
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(limiter.consumeAuth).toHaveBeenNthCalledWith(
      1,
      'login-ip',
      '203.0.113.8',
      10,
      900,
    );
    expect(limiter.consumeAuth.mock.calls[1]?.[0]).toBe('login-email');
    expect(limiter.consumeAuth.mock.calls[1]?.[1]).toMatch(/^[a-f0-9]{64}$/);
    expect(limiter.consumeAuth.mock.calls[1]?.[1]).not.toContain('person');
  });
});
