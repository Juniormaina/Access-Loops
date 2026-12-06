import { readdirSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import type { Server as HttpServer } from 'node:http';
import { BadRequestException, type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Client } from 'pg';
import supertest from 'supertest';
import { AppModule } from '../src/app.module.js';
import { createTestDb, type TestDatabase } from './create-test-db.js';
import { RedisRateLimitService } from '../src/common/logging/redis-rate-limit.service.js';

class MockRedisRateLimitService {
  middleware = (_req: unknown, _res: unknown, next: () => void) => void next();
  consumeAuth = () => Promise.resolve();
}

const migrationRoot = new URL('../prisma/migrations/', import.meta.url);
const hasMigrations = (() => {
  try {
    return readdirSync(migrationRoot, { withFileTypes: true }).some((entry) =>
      entry.isDirectory(),
    );
  } catch {
    return false;
  }
})();

const describeWithMigrations = hasMigrations ? describe : describe.skip;

const ORIGIN = 'http://localhost:3000';
const PASSWORD = 'a long test passphrase 123';
const CONSENTS = [
  { purpose: 'TERMS_OF_SERVICE', policyVersion: 'terms-e2e-v1' },
  { purpose: 'PRIVACY_NOTICE', policyVersion: 'privacy-e2e-v1' },
];

interface RegisterBody {
  user: { id: string; email: string; fullName: string };
  accessToken: string;
}

interface RefreshBody {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  mfaRequired: boolean;
}

interface MeBody {
  id: string;
  email: string;
  activeOrganisationId: string | null;
  memberships: Array<{ organisationId: string }>;
}

interface SwitchOrgBody {
  accessToken: string;
}

interface ErrorBody {
  message: string;
  code?: string;
}

function cookieValue(headers: supertest.Response['headers']): string {
  const header = headers['set-cookie'];
  if (!Array.isArray(header) || header.length === 0) {
    throw new Error('expected a Set-Cookie header');
  }
  return String(header[0]).split(';')[0]!;
}

function registerPayload(email: string) {
  return {
    email,
    password: PASSWORD,
    fullName: 'Auth HTTP E2E',
    consents: CONSENTS,
  };
}

async function registerUser(
  agent: ReturnType<typeof supertest>,
  suffix: string,
): Promise<{
  email: string;
  userId: string;
  accessToken: string;
  refreshCookie: string;
}> {
  const email = `auth-http-${suffix}-${Date.now()}-${randomValue()}@example.test`;
  const res = await agent
    .post('/api/v1/auth/register')
    .send(registerPayload(email));
  expect(res.status).toBe(201);
  const body = res.body as RegisterBody;
  expect(body.refreshToken).toBeUndefined();
  return {
    email,
    userId: body.user.id,
    accessToken: body.accessToken,
    refreshCookie: cookieValue(res.headers),
  };
}

function randomValue(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

describeWithMigrations('Auth HTTP session restoration and organisation switching', () => {
  let database: TestDatabase;
  let admin: Client;
  let app: INestApplication;
  let agent: ReturnType<typeof supertest.agent>;

  beforeAll(async () => {
    database = await createTestDb();
    process.env['DATABASE_URL'] = database.appDatabaseUrl;
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(RedisRateLimitService)
      .useClass(MockRedisRateLimitService)
      .compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: false },
        exceptionFactory: (errors) =>
          new BadRequestException({
            code: 'VALIDATION_ERROR',
            fields: errors.slice(0, 10).map((error) => ({
              field: error.property,
              constraints: Object.keys(error.constraints ?? {}).slice(0, 5),
            })),
          }),
      }),
    );
    await app.init();
    agent = supertest(app.getHttpServer() as HttpServer);
    admin = new Client({ connectionString: database.container.getConnectionUri() });
    await admin.connect();
  }, 120_000);

  afterAll(async () => {
    await app?.close();
    await admin?.end();
    await database?.close();
  });

  describe('session restoration (POST /auth/refresh)', () => {
    it('restores an authenticated session and rotates the refresh cookie', async () => {
      const { userId, accessToken: firstAccess, refreshCookie: firstCookie } =
        await registerUser(agent, 'restore');
      const res = await agent
        .post('/api/v1/auth/refresh')
        .set('Cookie', firstCookie)
        .set('origin', ORIGIN)
        .set('x-accessloop-csrf', '1');
      expect(res.status).toBe(201);
      const refreshed = res.body as RefreshBody;
      expect(refreshed).toMatchObject({
        tokenType: 'Bearer',
        expiresIn: 900,
        mfaRequired: false,
      });
      expect(typeof refreshed.accessToken).toBe('string');
      expect(refreshed.accessToken).not.toBe(firstAccess);
      expect(refreshed.refreshToken).toBeUndefined();
      const refreshedCookie = cookieValue(res.headers);
      expect(refreshedCookie).not.toBe(firstCookie);
      const refreshedName = refreshedCookie.split('=')[0];
      expect(refreshedName).toBe('accessloop_refresh');
      const firstName = firstCookie.split('=')[0];
      expect(firstName).toBe('accessloop_refresh');
      expect(res.headers['set-cookie']).toEqual(
        expect.arrayContaining([
          expect.stringContaining('HttpOnly'),
          expect.stringContaining('Secure'),
          expect.stringContaining('SameSite=Strict'),
          expect.stringContaining('Path=/api/v1/auth'),
          expect.stringContaining('Max-Age=2592000'),
        ]),
      );
      expect(userId).toBeDefined();
    });

    it('authenticates a subsequent GET /users/me with the restored access token', async () => {
      const { refreshCookie } = await registerUser(
        agent,
        'restore-me',
      );
      const refresh = await agent
        .post('/api/v1/auth/refresh')
        .set('Cookie', refreshCookie)
        .set('origin', ORIGIN)
        .set('x-accessloop-csrf', '1');
      expect(refresh.status).toBe(201);
      const refreshedToken = (refresh.body as RefreshBody).accessToken;
      const res = await agent
        .get('/api/v1/users/me')
        .set('Authorization', `Bearer ${refreshedToken}`);
      expect(res.status).toBe(200);
      const me = res.body as MeBody;
      expect(me.id).toBeDefined();
      expect(me.email).toContain('@example.test');
    });

    it('rejects a missing refresh cookie', async () => {
      await registerUser(agent, 'missing-cookie');
      const res = await agent
        .post('/api/v1/auth/refresh')
        .set('origin', ORIGIN)
        .set('x-accessloop-csrf', '1');
      expect(res.status).toBe(403);
      expect((res.body as ErrorBody).message).toContain('Refresh cookie is missing.');
    });

    it('rejects an invalid refresh cookie', async () => {
      await registerUser(agent, 'invalid-cookie');
      const res = await agent
        .post('/api/v1/auth/refresh')
        .set('Cookie', 'accessloop_refresh=invalid.token.value')
        .set('origin', ORIGIN)
        .set('x-accessloop-csrf', '1');
      expect(res.status).toBe(401);
      expect((res.body as ErrorBody).message).toContain('Invalid email or password.');
    });

    it('rejects an expired refresh cookie', async () => {
      const { refreshCookie, userId } = await registerUser(
        agent,
        'expired-cookie',
      );
      const token = refreshCookie.split('=')[1]!;
      const tokenHash = createHash('sha256').update(token).digest('hex');
      await admin.query(
        `UPDATE refresh_tokens SET expires_at = now() - interval '1 second' WHERE token_hash = $1`,
        [tokenHash],
      );
      const res = await agent
        .post('/api/v1/auth/refresh')
        .set('Cookie', refreshCookie)
        .set('origin', ORIGIN)
        .set('x-accessloop-csrf', '1');
      expect(res.status).toBe(401);
      expect((res.body as ErrorBody).message).toContain('Invalid email or password.');
      expect(userId).toBeDefined();
    });

    it('enforces CSRF when the Origin header is missing', async () => {
      const { refreshCookie } = await registerUser(agent, 'csrf-no-origin');
      const res = await agent
        .post('/api/v1/auth/refresh')
        .set('Cookie', refreshCookie)
        .set('x-accessloop-csrf', '1');
      expect(res.status).toBe(403);
      expect((res.body as ErrorBody).message).toContain('CSRF validation failed.');
    });

    it('enforces CSRF when the Origin is untrusted', async () => {
      const { refreshCookie } = await registerUser(agent, 'csrf-untrusted');
      const res = await agent
        .post('/api/v1/auth/refresh')
        .set('Cookie', refreshCookie)
        .set('origin', 'https://attacker.test')
        .set('x-accessloop-csrf', '1');
      expect(res.status).toBe(403);
      expect((res.body as ErrorBody).message).toContain('CSRF validation failed.');
    });

    it('enforces CSRF when the custom header is missing', async () => {
      const { refreshCookie } = await registerUser(agent, 'csrf-no-header');
      const res = await agent
        .post('/api/v1/auth/refresh')
        .set('Cookie', refreshCookie)
        .set('origin', ORIGIN);
      expect(res.status).toBe(403);
      expect((res.body as ErrorBody).message).toContain('CSRF validation failed.');
    });
  });

  describe('organisation switching (POST /auth/switch-org)', () => {
    it('switches to an organisation the authenticated user belongs to', async () => {
      const { userId, accessToken: beforeToken } = await registerUser(
        agent,
        'switch-member',
      );
      const organisationId = randomUUID();
      await admin.query(
        `INSERT INTO organisations (id, name, type, country_code, verification_status, updated_at) VALUES ($1, 'Switch Target Org', 'NGO', 'KE', 'VERIFIED', now())`,
        [organisationId],
      );
      await admin.query(
        `INSERT INTO organisation_members (id, user_id, organisation_id, role, created_at) VALUES ($1, $2, $3, 'ORG_ADMIN', now())`,
        [randomUUID(), userId, organisationId],
      );
      const res = await agent
        .post('/api/v1/auth/switch-org')
        .set('Authorization', `Bearer ${beforeToken}`)
        .send({ organisationId });
      expect(res.status).toBe(201);
      const switchedBody = res.body as SwitchOrgBody;
      expect(typeof switchedBody.accessToken).toBe('string');
      expect(switchedBody.accessToken).not.toBe(beforeToken);
      expect(switchedBody.refreshToken).toBeUndefined();
    });

    it('reflects the active organisation in a subsequent GET /users/me', async () => {
      const { userId, accessToken } = await registerUser(
        agent,
        'switch-reflect',
      );
      const organisationId = randomUUID();
      await admin.query(
        `INSERT INTO organisations (id, name, type, country_code, verification_status, updated_at) VALUES ($1, 'Reflect Target Org', 'NGO', 'KE', 'VERIFIED', now())`,
        [organisationId],
      );
      await admin.query(
        `INSERT INTO organisation_members (id, user_id, organisation_id, role, created_at) VALUES ($1, $2, $3, 'ORG_ADMIN', now())`,
        [randomUUID(), userId, organisationId],
      );
      const switched = await agent
        .post('/api/v1/auth/switch-org')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ organisationId });
      expect(switched.status).toBe(201);
      const switchedToken = (switched.body as SwitchOrgBody).accessToken;
      const me = await agent
        .get('/api/v1/users/me')
        .set('Authorization', `Bearer ${switchedToken}`);
      expect(me.status).toBe(200);
      const meBody = me.body as MeBody;
      expect(meBody.activeOrganisationId).toBe(organisationId);
      expect(
        meBody.memberships.some(
          (membership: { organisationId: string }) =>
            membership.organisationId === organisationId,
        ),
      ).toBe(true);
      expect(userId).toBeDefined();
    });

    it('preserves the selected organisation across a refresh', async () => {
      const { userId, accessToken, refreshCookie } = await registerUser(
        agent,
        'refresh-org',
      );
      const organisationId = randomUUID();
      await admin.query(
        `INSERT INTO organisations (id, name, type, country_code, verification_status, updated_at) VALUES ($1, 'Refresh Target Org', 'NGO', 'KE', 'VERIFIED', now())`,
        [organisationId],
      );
      await admin.query(
        `INSERT INTO organisation_members (id, user_id, organisation_id, role, created_at) VALUES ($1, $2, $3, 'ORG_ADMIN', now())`,
        [randomUUID(), userId, organisationId],
      );
      const switched = await agent
        .post('/api/v1/auth/switch-org')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ organisationId });
      expect(switched.status).toBe(201);

      const refresh = await agent
        .post('/api/v1/auth/refresh')
        .set('Cookie', refreshCookie)
        .set('origin', ORIGIN)
        .set('x-accessloop-csrf', '1');
      expect(refresh.status).toBe(201);
      const refreshedToken = (refresh.body as RefreshBody).accessToken;

      const me = await agent
        .get('/api/v1/users/me')
        .set('Authorization', `Bearer ${refreshedToken}`);
      expect(me.status).toBe(200);
      expect((me.body as MeBody).activeOrganisationId).toBe(organisationId);
    });

    it('rejects switching to an organisation without membership and keeps the previous context', async () => {
      const { userId, accessToken } = await registerUser(
        agent,
        'switch-foreign',
      );
      const foreignId = randomUUID();
      await admin.query(
        `INSERT INTO organisations (id, name, type, country_code, verification_status, updated_at) VALUES ($1, 'Foreign Org', 'NGO', 'KE', 'VERIFIED', now())`,
        [foreignId],
      );
      const res = await agent
        .post('/api/v1/auth/switch-org')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ organisationId: foreignId });
      expect(res.status).toBe(404);
      expect((res.body as ErrorBody).message).toContain('Organisation membership not found.');
      const me = await agent
        .get('/api/v1/users/me')
        .set('Authorization', `Bearer ${accessToken}`);
      expect(me.status).toBe(200);
      const meBody2 = me.body as MeBody;
      expect(meBody2.activeOrganisationId).toBeNull();
      expect(userId).toBeDefined();
    });

    it('rejects unauthenticated organisation switching', async () => {
      await registerUser(agent, 'switch-unauthed');
      const res = await agent
        .post('/api/v1/auth/switch-org')
        .send({ organisationId: randomUUID() });
      expect(res.status).toBe(401);
      expect((res.body as ErrorBody).message).toContain('Authentication required.');
    });

    it('rejects switching to a soft-deleted organisation', async () => {
      const { userId, accessToken } = await registerUser(
        agent,
        'switch-deleted',
      );
      const organisationId = randomUUID();
      await admin.query(
        `INSERT INTO organisations (id, name, type, country_code, verification_status, updated_at, deleted_at) VALUES ($1, 'Deleted Org', 'NGO', 'KE', 'VERIFIED', now(), now())`,
        [organisationId],
      );
      await admin.query(
        `INSERT INTO organisation_members (id, user_id, organisation_id, role, created_at) VALUES ($1, $2, $3, 'ORG_ADMIN', now())`,
        [randomUUID(), userId, organisationId],
      );
      const res = await agent
        .post('/api/v1/auth/switch-org')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ organisationId });
      expect(res.status).toBe(404);
      expect((res.body as ErrorBody).message).toContain('Organisation membership not found.');
      expect(userId).toBeDefined();
    });

    it('rejects an invalid organisationId payload', async () => {
      const { accessToken } = await registerUser(agent, 'switch-invalid');
      const res = await agent
        .post('/api/v1/auth/switch-org')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ organisationId: 'not-a-uuid' });
      expect(res.status).toBe(400);
      expect((res.body as ErrorBody).code).toBe('VALIDATION_ERROR');
    });
  });
});
