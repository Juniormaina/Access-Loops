import {
  UnauthorizedException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { createHash } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { Client } from 'pg';
import { AuditModule } from '../src/audit/audit.module.js';
import { AppConfigModule } from '../src/config/config.module.js';
import { AccessTokenService } from '../src/auth/access-token.service.js';
import { AuthService } from '../src/auth/auth.service.js';
import { PasswordHasherService } from '../src/auth/password-hasher.service.js';
import { PrismaModule } from '../src/prisma/prisma.module.js';
import { DbContextService } from '../src/prisma/db-context.service.js';
import { createTestDb, type TestDatabase } from './create-test-db.js';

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

describeWithMigrations('Auth flows (PostgreSQL migrations)', () => {
  let database: TestDatabase;
  let admin: Client;
  let module: TestingModule;
  let auth: AuthService;
  let contexts: DbContextService;

  beforeAll(async () => {
    database = await createTestDb();
    process.env['NODE_ENV'] = 'test';
    process.env['DATABASE_URL'] = database.appDatabaseUrl;
    process.env['REDIS_URL'] = 'redis://localhost:6379';
    process.env['CORS_ORIGINS'] = 'http://localhost:3000';
    process.env['TRUST_PROXY_HOPS'] = '0';
    process.env['BODY_LIMIT'] = '1048576';
    process.env['REQUEST_TIMEOUT_MS'] = '15000';
    process.env['LOG_LEVEL'] = 'info';
    process.env['JWT_ISSUER'] = 'https://api.example.test';
    process.env['JWT_AUDIENCE'] = 'accessloop-api';
    process.env['JWT_ACCESS_KEY_BASE64'] = Buffer.alloc(32, 1).toString(
      'base64',
    );
    process.env['JWT_ACCESS_KEY_ID'] = 'e2e-current';
    process.env['JWT_REFRESH_KEY_BASE64'] = Buffer.alloc(32, 2).toString(
      'base64',
    );
    process.env['JWT_ACCESS_TTL_SECONDS'] = '900';
    process.env['JWT_REFRESH_TTL_SECONDS'] = '2592000';
    process.env['CRYPTO_KEY_PROVIDER'] = 'env';
    process.env['CRYPTO_KEK_ID'] = 'e2e-key';
    process.env['CRYPTO_KEK_BASE64'] = Buffer.alloc(32).toString('base64');
    process.env['THROTTLE_TTL_MS'] = '60000';
    process.env['THROTTLE_LIMIT'] = '60';
    process.env['ALLOW_UNSAFE_DB_ROLE_FOR_TESTS'] = 'false';
    process.env['TERMS_POLICY_VERSION'] = 'terms-e2e-v1';
    process.env['PRIVACY_POLICY_VERSION'] = 'privacy-e2e-v1';
    process.env['PASSWORD_RESET_ENABLED'] = 'false';
    module = await Test.createTestingModule({
      imports: [AppConfigModule, PrismaModule, AuditModule],
      providers: [AuthService, AccessTokenService, PasswordHasherService],
    }).compile();
    auth = module.get(AuthService);
    contexts = module.get(DbContextService);
    await module.init();
    admin = new Client({
      connectionString: database.container.getConnectionUri(),
    });
    await admin.connect();
  }, 120_000);

  afterAll(async () => {
    await admin?.end();
    await module?.close();
    await database?.close();
  });

  it('registers USER with both current consents, then rejects duplicate email', async () => {
    const input = {
      email: 'auth.e2e@example.test',
      password: 'a long test passphrase 123',
      fullName: 'Auth E2E',
      consents: [
        { purpose: 'TERMS_OF_SERVICE', policyVersion: 'terms-e2e-v1' },
        { purpose: 'PRIVACY_NOTICE', policyVersion: 'privacy-e2e-v1' },
      ],
      platformRole: 'ADMIN',
      organisationId: '00000000-0000-4000-8000-000000000099',
    } as never;
    const result = await auth.register(input);
    expect(result.accessToken).toBeTruthy();
    const role = await contexts.runAsUser(result.user.id, undefined, (tx) =>
      tx.user.findUnique({
        where: { id: result.user.id },
        select: { platformRole: true },
      }),
    );
    expect(role?.platformRole).toBe('USER');
    await expect(auth.register(input)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('persists progressive lockout before returning the generic login error', async () => {
    const input = {
      email: 'auth.e2e@example.test',
      password: 'incorrect passphrase',
    };
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await expect(auth.login(input)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    }
    const user = await admin.query<{
      failed_login_count: number;
      locked_until: Date | null;
    }>(
      `SELECT c.failed_login_count, c.locked_until FROM user_credentials c JOIN users u ON u.id = c.user_id WHERE u.email = $1`,
      ['auth.e2e@example.test'],
    );
    expect(user.rows[0]?.failed_login_count).toBe(5);
    expect(user.rows[0]?.locked_until).toBeInstanceOf(Date);
    await expect(
      auth.login({
        email: 'missing.e2e@example.test',
        password: input.password,
      }),
    ).rejects.toThrow('Invalid email or password.');
  }, 30_000);

  it('rotates refresh tokens, allows the short race grace, and revokes a reused family', async () => {
    await admin.query(
      `UPDATE user_credentials SET failed_login_count = 0, locked_until = NULL WHERE user_id = (SELECT id FROM users WHERE email = $1)`,
      ['auth.e2e@example.test'],
    );
    const login = await auth.login({
      email: 'auth.e2e@example.test',
      password: 'a long test passphrase 123',
    });
    const first = login.refreshToken;
    const rotated = await auth.refresh(first);
    await expect(auth.refresh(first)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    const rotatedAgain = await auth.refresh(rotated.refreshToken);
    const [userId, familyId] = first.split('.');
    const tokenHash = createHash('sha256')
      .update(rotatedAgain.refreshToken)
      .digest('hex');
    await admin.query(
      `UPDATE refresh_tokens SET revoked_at = now() - interval '1 minute' WHERE user_id = $1::uuid AND family_id = $2::uuid AND token_hash = $3`,
      [userId, familyId, tokenHash],
    );
    await expect(
      auth.refresh(rotatedAgain.refreshToken),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    const active = await admin.query<{ count: string }>(
      `SELECT count(*)::text AS count FROM refresh_tokens WHERE user_id = $1::uuid AND family_id = $2::uuid AND revoked_at IS NULL`,
      [userId, familyId],
    );
    expect(active.rows[0]?.count).toBe('0');
  }, 30_000);

  it('serializes concurrent refresh attempts so only one old token rotation succeeds', async () => {
    const login = await auth.login({
      email: 'auth.e2e@example.test',
      password: 'a long test passphrase 123',
    });
    const results = await Promise.allSettled([
      auth.refresh(login.refreshToken),
      auth.refresh(login.refreshToken),
    ]);
    const successes = results.filter(
      (
        result,
      ): result is PromiseFulfilledResult<
        Awaited<ReturnType<AuthService['refresh']>>
      > => result.status === 'fulfilled',
    );
    expect(successes).toHaveLength(1);
    const followup = await auth.refresh(successes[0]!.value.refreshToken);
    expect(followup.accessToken).toBeTruthy();
  }, 30_000);

  it('rejects an expired opaque refresh token', async () => {
    const login = await auth.login({
      email: 'auth.e2e@example.test',
      password: 'a long test passphrase 123',
    });
    const tokenHash = createHash('sha256')
      .update(login.refreshToken)
      .digest('hex');
    await admin.query(
      `UPDATE refresh_tokens SET expires_at = now() - interval '1 second' WHERE token_hash = $1`,
      [tokenHash],
    );
    await expect(auth.refresh(login.refreshToken)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  }, 30_000);

  it('does not switch a user into an organisation where they have no membership', async () => {
    const login = await auth.login({
      email: 'auth.e2e@example.test',
      password: 'a long test passphrase 123',
    });
    const user = await admin.query<{ id: string }>(
      `SELECT id FROM users WHERE email = $1`,
      ['auth.e2e@example.test'],
    );
    const organisationId = '00000000-0000-4000-8000-000000000099';
    await admin.query(
      `INSERT INTO organisations (id, name, type, country_code, updated_at) VALUES ($1, 'Foreign E2E Org', 'HOSPITAL', 'KE', now())`,
      [organisationId],
    );
    const familyId = login.refreshToken.split('.')[1] ?? '';
    await expect(
      auth.switchOrganisation(
        {
          userId: user.rows[0]!.id,
          activeOrganisationId: null,
          sessionFamilyId: familyId,
          platformRole: 'USER',
          organisationRole: null,
          permissions: [],
        },
        { organisationId },
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  }, 30_000);
});
