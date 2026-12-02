import { readdirSync } from 'node:fs';
import { Client } from 'pg';
import { Test, type TestingModule } from '@nestjs/testing';
import { AuditService } from '../src/audit/audit.service.js';
import { AppConfigModule } from '../src/config/config.module.js';
import { DbContextService } from '../src/prisma/db-context.service.js';
import { PrismaModule } from '../src/prisma/prisma.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestDb, type TestDatabase } from './create-test-db.js';

const migrationRoot = new URL('../prisma/migrations/', import.meta.url);
let hasMigrationFiles = false;
try {
  hasMigrationFiles = readdirSync(migrationRoot, { withFileTypes: true }).some(
    (entry) => entry.isDirectory(),
  );
} catch {
  hasMigrationFiles = false;
}

const describeWithMigrations = hasMigrationFiles ? describe : describe.skip;
const userA = '00000000-0000-4000-8000-00000000000a';
const userB = '00000000-0000-4000-8000-00000000000b';

describeWithMigrations('PostgreSQL RLS context (real migrations)', () => {
  let database: TestDatabase;
  let admin: Client;
  let prisma: PrismaService;
  let context: DbContextService;
  let testingModule: TestingModule;

  beforeAll(async () => {
    database = await createTestDb();
    const appUrl = new URL(database.appDatabaseUrl);
    appUrl.searchParams.set('connection_limit', '1');
    appUrl.searchParams.set('pool_timeout', '10');
    process.env['NODE_ENV'] = 'test';
    process.env['DATABASE_URL'] = appUrl.toString();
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
    process.env['CRYPTO_KEK_ID'] = 'test-key';
    process.env['CRYPTO_KEK_BASE64'] = Buffer.alloc(32).toString('base64');
    process.env['THROTTLE_TTL_MS'] = '60000';
    process.env['THROTTLE_LIMIT'] = '60';
    process.env['TERMS_POLICY_VERSION'] = 'terms-e2e-v1';
    process.env['PRIVACY_POLICY_VERSION'] = 'privacy-e2e-v1';
    process.env['PASSWORD_RESET_ENABLED'] = 'false';
    process.env['ALLOW_UNSAFE_DB_ROLE_FOR_TESTS'] = 'false';
    testingModule = await Test.createTestingModule({
      imports: [AppConfigModule, PrismaModule],
    }).compile();
    prisma = testingModule.get(PrismaService);
    context = testingModule.get(DbContextService);
    await prisma.onModuleInit();
    admin = new Client({
      connectionString: database.container.getConnectionUri(),
    });
    await admin.connect();
    await admin.query(
      `INSERT INTO users (id, email, full_name, platform_role, status)
       VALUES ($1, $2, $3, 'USER', 'ACTIVE'), ($4, $5, $6, 'USER', 'ACTIVE')`,
      [userA, 'a@example.test', 'User A', userB, 'b@example.test', 'User B'],
    );
  }, 120_000);

  afterAll(async () => {
    await admin?.end();
    await testingModule?.close();
    await database?.close();
  });

  it('returns no tenant rows without a user context', async () => {
    const count = await context.run({}, (tx) => tx.user.count());
    expect(count).toBe(0);
  });

  it('prevents one requester from reading another user by id', async () => {
    const rows = await context.run({ userId: userA }, (tx) =>
      tx.user.findMany({ where: { id: userB } }),
    );
    expect(rows).toEqual([]);
  });

  it('clears transaction-local identity after both commit and rollback', async () => {
    const first = await context.run({ userId: userA }, async (tx) => {
      const rows = await tx.$queryRaw<
        Array<{ identity: string }>
      >`SELECT current_setting('app.user_id', true) AS identity`;
      return rows[0]?.identity;
    });
    expect(first).toBe(userA);
    const afterCommit = await context.run({}, async (tx) => {
      const rows = await tx.$queryRaw<
        Array<{ identity: string }>
      >`SELECT current_setting('app.user_id', true) AS identity`;
      return rows[0]?.identity;
    });
    expect(afterCommit).toBe('');

    await expect(
      context.run({ userId: userA }, () =>
        Promise.reject(new Error('rollback test')),
      ),
    ).rejects.toThrow('rollback test');
    const afterRollback = await context.run({}, async (tx) => {
      const rows = await tx.$queryRaw<
        Array<{ identity: string }>
      >`SELECT current_setting('app.user_id', true) AS identity`;
      return rows[0]?.identity;
    });
    expect(afterRollback).toBe('');
  });

  it('keeps 50 concurrent alternating identities isolated with a one-connection pool', async () => {
    const results = await Promise.all(
      Array.from({ length: 50 }, (_, index) => {
        const expected = index % 2 === 0 ? userA : userB;
        return context.run({ userId: expected }, async (tx) => {
          const rows = await tx.$queryRaw<
            Array<{ identity: string }>
          >`SELECT current_setting('app.user_id', true) AS identity`;
          return { expected, actual: rows[0]?.identity };
        });
      }),
    );
    expect(results.every((result) => result.actual === result.expected)).toBe(
      true,
    );
  });

  it('lets the database trigger own audit sequence and hash fields', async () => {
    const audit = new AuditService();
    await context.run({ userId: userA }, (tx) =>
      audit.record(tx, {
        actorUserId: userA,
        action: 'test.event',
        entityType: 'test',
        metadata: { status: 'ok' },
      }),
    );
    const prior = await admin.query<{ chain_seq: string; row_hash: string }>(
      `SELECT chain_seq, row_hash FROM audit_logs WHERE chain_key = 'platform' ORDER BY chain_seq DESC LIMIT 1`,
    );
    const inserted = await admin.query<{
      chain_seq: string;
      prev_hash: string | null;
      row_hash: string;
    }>(
      `INSERT INTO audit_logs (chain_key, action, entity_type, metadata, chain_seq, prev_hash, row_hash)
       VALUES ('platform', 'test.trigger', 'test', '{}'::jsonb, 999999, 'forged', 'forged')
       RETURNING chain_seq, prev_hash, row_hash`,
    );
    const last = inserted.rows[0];
    expect(last).toBeDefined();
    expect(last?.row_hash).not.toBe('forged');
    expect(Number(last?.chain_seq)).toBe(Number(prior.rows[0]?.chain_seq) + 1);
    expect(last?.prev_hash).toBe(prior.rows[0]?.row_hash);
  });
});
