import { randomUUID } from 'node:crypto';
import { Test, type TestingModule } from '@nestjs/testing';
import { Client } from 'pg';
import { AuditModule } from '../src/audit/audit.module.js';
import { permissionsFor } from '../src/auth/permissions.js';
import { AppConfigModule } from '../src/config/config.module.js';
import { CryptoModule } from '../src/crypto/crypto.module.js';
import { DOMAIN_EVENT_PORT } from '../src/common/events/domain-event.port.js';
import { IdempotencyModule } from '../src/common/idempotency/idempotency.module.js';
import { PrismaModule } from '../src/prisma/prisma.module.js';
import { DbContextService } from '../src/prisma/db-context.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { RequestsService } from '../src/requests/requests.service.js';
import { WorkflowRepository } from '../src/requests/workflow.repository.js';
import { LoansService } from '../src/loans/loans.service.js';
import { UsersService } from '../src/users/users.service.js';
import { UsersRepository } from '../src/users/users.repository.js';
import { createTestDb, type TestDatabase } from './create-test-db.js';

describe('serialized request and loan transitions with real RLS', () => {
  let database: TestDatabase;
  let owner: Client;
  let moduleRef: TestingModule;
  let prisma: PrismaService;
  let requests: RequestsService;
  let loans: LoansService;
  let users: UsersService;
  let contexts: DbContextService;
  const orgId = randomUUID();
  const foreignOrgId = randomUUID();
  const staffId = randomUUID();
  const foreignStaffId = randomUUID();
  const categoryId = randomUUID();
  const deviceId = randomUUID();
  const secondDeviceId = randomUUID();
  const requestIds = Array.from({ length: 21 }, () => randomUUID());
  const borrowerIds = Array.from({ length: 21 }, () => randomUUID());
  const staff = {
    userId: staffId,
    activeOrganisationId: orgId,
    sessionFamilyId: randomUUID(),
    platformRole: 'USER' as const,
    organisationRole: 'ORG_STAFF' as const,
    permissions: permissionsFor('USER', 'ORG_STAFF'),
  };

  beforeAll(async () => {
    database = await createTestDb();
    owner = new Client({
      connectionString: database.container.getConnectionUri(),
    });
    await owner.connect();
    const appUrl = new URL(database.appDatabaseUrl);
    appUrl.searchParams.set('connection_limit', '10');
    process.env.DATABASE_URL = appUrl.toString();
    process.env.NODE_ENV = 'test';
    process.env.REDIS_URL = 'redis://localhost:6379';
    process.env.CORS_ORIGINS = 'http://localhost:3000';
    process.env.TRUST_PROXY_HOPS = '0';
    process.env.BODY_LIMIT = '1048576';
    process.env.REQUEST_TIMEOUT_MS = '15000';
    process.env.LOG_LEVEL = 'info';
    process.env.JWT_ISSUER = 'https://api.example.test';
    process.env.JWT_AUDIENCE = 'accessloop-api';
    process.env.JWT_ACCESS_KEY_BASE64 = Buffer.alloc(32, 1).toString('base64');
    process.env.JWT_ACCESS_KEY_ID = 'workflow-test';
    process.env.JWT_REFRESH_KEY_BASE64 = Buffer.alloc(32, 2).toString('base64');
    process.env.JWT_ACCESS_TTL_SECONDS = '900';
    process.env.JWT_REFRESH_TTL_SECONDS = '2592000';
    process.env.CRYPTO_KEY_PROVIDER = 'env';
    process.env.CRYPTO_KEK_ID = 'workflow-test-key';
    process.env.CRYPTO_KEK_BASE64 = Buffer.alloc(32, 3).toString('base64');
    process.env.THROTTLE_TTL_MS = '60000';
    process.env.THROTTLE_LIMIT = '60';
    process.env.TERMS_POLICY_VERSION = 'terms-test';
    process.env.PRIVACY_POLICY_VERSION = 'privacy-test';
    process.env.HEALTH_DATA_POLICY_VERSION = 'health-test-v1';
    process.env.PASSWORD_RESET_ENABLED = 'false';
    process.env.ALLOW_UNSAFE_DB_ROLE_FOR_TESTS = 'false';
    moduleRef = await Test.createTestingModule({
      imports: [
        AppConfigModule,
        PrismaModule,
        CryptoModule,
        AuditModule,
        IdempotencyModule,
      ],
      providers: [
        WorkflowRepository,
        RequestsService,
        LoansService,
        UsersService,
        UsersRepository,
        {
          provide: DOMAIN_EVENT_PORT,
          useValue: { dispatch: () => Promise.resolve() },
        },
      ],
    }).compile();
    prisma = moduleRef.get(PrismaService);
    requests = moduleRef.get(RequestsService);
    loans = moduleRef.get(LoansService);
    users = moduleRef.get(UsersService);
    contexts = moduleRef.get(DbContextService);
    await prisma.onModuleInit();
    const now = new Date();
    await owner.query(
      `INSERT INTO users (id,email,full_name,updated_at) VALUES ($1,'staff@example.test','Staff',$2)`,
      [staffId, now],
    );
    await owner.query(
      `INSERT INTO users (id,email,full_name,updated_at) VALUES ($1,'foreign-staff@example.test','Foreign staff',$2)`,
      [foreignStaffId, now],
    );
    for (const [index, borrowerId] of borrowerIds.entries()) {
      await owner.query(
        `INSERT INTO users (id,email,full_name,updated_at) VALUES ($1,$2,'Borrower',$3)`,
        [borrowerId, `borrower-${index}@example.test`, now],
      );
    }
    const consentOwner = borrowerIds[0];
    if (!consentOwner) throw new Error('Consent fixture user missing.');
    await owner.query(
      `INSERT INTO consent_records (id,user_id,purpose,policy_version) VALUES ($1,$2,'HEALTH_DATA_PROCESSING','health-test-v1')`,
      [randomUUID(), consentOwner],
    );
    await owner.query(
      `INSERT INTO organisations (id,name,type,country_code,verification_status,updated_at) VALUES ($1,'Workflow Org','NGO','KE','VERIFIED',$2)`,
      [orgId, now],
    );
    await owner.query(
      `INSERT INTO organisations (id,name,type,country_code,verification_status,updated_at) VALUES ($1,'Foreign Org','NGO','KE','VERIFIED',$2)`,
      [foreignOrgId, now],
    );
    await owner.query(
      `INSERT INTO organisation_members (id,user_id,organisation_id,role) VALUES ($1,$2,$3,'ORG_STAFF')`,
      [randomUUID(), staffId, orgId],
    );
    await owner.query(
      `INSERT INTO organisation_members (id,user_id,organisation_id,role) VALUES ($1,$2,$3,'ORG_STAFF')`,
      [randomUUID(), foreignStaffId, foreignOrgId],
    );
    await owner.query(
      `INSERT INTO device_categories (id,name) VALUES ($1,'Workflow mobility aid')`,
      [categoryId],
    );
    await owner.query(
      `INSERT INTO assistive_devices (id,asset_tag,name,category_id,organisation_id,updated_at) VALUES ($1,'WF-1','Concurrent device',$3,$4,$5),($2,'WF-2','Second device',$3,$4,$5)`,
      [deviceId, secondDeviceId, categoryId, orgId, now],
    );
    const start = new Date(Date.now() + 3_600_000);
    const due = new Date(Date.now() + 7_200_000);
    for (let index = 0; index < requestIds.length; index++) {
      const requestId = requestIds[index];
      const borrowerId = borrowerIds[index];
      if (!requestId || !borrowerId)
        throw new Error('Test fixture UUID missing.');
      await owner.query(
        `INSERT INTO device_requests (id,user_id,device_id,organisation_id,requested_starts_at,requested_due_at,updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [
          requestId,
          borrowerId,
          index === 20 ? secondDeviceId : deviceId,
          orgId,
          start,
          due,
          now,
        ],
      );
    }
  }, 120_000);

  afterAll(async () => {
    await moduleRef?.close();
    await owner?.end();
    await database?.close();
  });

  it('returns 404 for requester decisions and foreign-tenant staff decisions', async () => {
    const requestId = requestIds[20];
    const borrowerId = borrowerIds[20];
    if (!requestId || !borrowerId)
      throw new Error('Test request fixture missing.');
    const requester = {
      userId: borrowerId,
      activeOrganisationId: null,
      sessionFamilyId: randomUUID(),
      platformRole: 'USER' as const,
      organisationRole: null,
      permissions: permissionsFor('USER', null),
    };
    const foreignStaff = {
      ...staff,
      userId: foreignStaffId,
      activeOrganisationId: foreignOrgId,
    };
    await expect(
      requests.decide(
        requester,
        requestId,
        'APPROVE',
        { reason: 'Allocation approved' },
        'requester-deny-key-001',
      ),
    ).rejects.toMatchObject({ statusCode: 404 });
    await expect(
      requests.decide(
        foreignStaff,
        requestId,
        'REJECT',
        { reason: 'Allocation not approved' },
        'foreign-deny-key-0001',
      ),
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it('encrypts optional justification and omits it from list and idempotency response bodies', async () => {
    const borrowerId = borrowerIds[0];
    if (!borrowerId) throw new Error('Test borrower fixture missing.');
    const requester = {
      userId: borrowerId,
      activeOrganisationId: null,
      sessionFamilyId: randomUUID(),
      platformRole: 'USER' as const,
      organisationRole: null,
      permissions: permissionsFor('USER', null),
    };
    const justification = 'I can collect the device on Monday.';
    const borrowerWithoutConsent = borrowerIds[1];
    if (!borrowerWithoutConsent)
      throw new Error('Test borrower fixture missing.');
    const unconsentedRequester = {
      ...requester,
      userId: borrowerWithoutConsent,
    };
    await expect(
      requests.create(
        unconsentedRequester,
        {
          deviceId: secondDeviceId,
          requestedStartsAt: new Date(Date.now() + 3_600_000).toISOString(),
          requestedDueAt: new Date(Date.now() + 7_200_000).toISOString(),
          justification,
        },
        'no-consent-request-key-0001',
      ),
    ).rejects.toMatchObject({ statusCode: 403 });
    const result = await requests.create(
      requester,
      {
        deviceId: secondDeviceId,
        requestedStartsAt: new Date(Date.now() + 3_600_000).toISOString(),
        requestedDueAt: new Date(Date.now() + 7_200_000).toISOString(),
        justification,
      },
      'request-create-key-0001',
    );
    const requestId = (result.body as { id: string }).id;
    expect(JSON.stringify(result.body)).not.toContain(justification);
    const ownList = await requests.listOwn(requester);
    expect(JSON.stringify(ownList)).not.toContain(justification);
    const stored = await owner.query<{
      justification_ciphertext: string;
      response_body: { id: string };
    }>(
      `SELECT r.justification_ciphertext, k.response_body FROM device_requests r JOIN idempotency_keys k ON k.user_id=r.user_id WHERE r.id=$1 AND k.key='request-create-key-0001'`,
      [requestId],
    );
    expect(stored.rows[0]?.justification_ciphertext).not.toContain(
      justification,
    );
    expect(JSON.stringify(stored.rows[0]?.response_body)).not.toContain(
      justification,
    );
    await expect(requests.findOne(requester, requestId)).resolves.toMatchObject(
      { justification },
    );
    await users.withdrawHealthDataConsent(requester);
    await expect(requests.findOne(requester, requestId)).resolves.toMatchObject(
      { justification: null },
    );
  });

  it('allows exactly one approval among concurrent requests for one device', async () => {
    const results = await Promise.allSettled(
      requestIds.slice(0, 20).map((id, index) => {
        if (!id) throw new Error('Test request fixture missing.');
        return requests.decide(
          staff,
          id,
          'APPROVE',
          { reason: 'Inventory allocation approved' },
          `approval-key-${String(index).padStart(8, '0')}`,
          `req-${index}`,
        );
      }),
    );
    const successes = results.filter((result) => result.status === 'fulfilled');
    expect(successes).toHaveLength(1);
    expect(
      results.filter((result) => result.status === 'rejected'),
    ).toHaveLength(19);
    const row = await contexts.runAsPrincipalInOrganisation(
      staff,
      orgId,
      (tx) =>
        tx.assistiveDevice.findUnique({
          where: { id: deviceId },
          select: { status: true },
        }),
    );
    expect(row?.status).toBe('RESERVED');
  }, 60_000);

  it('serializes double approval, handover and return', async () => {
    const secondRequest = requestIds[20];
    if (!secondRequest) throw new Error('Test request fixture missing.');
    const approved = await requests.decide(
      staff,
      secondRequest,
      'APPROVE',
      { reason: 'Inventory allocation approved' },
      'approval-key-double-0001',
    );
    const loanId = (approved.body as { loanId: string }).loanId;
    const doubleApprove = await Promise.allSettled([
      requests.decide(
        staff,
        secondRequest,
        'APPROVE',
        { reason: 'Inventory allocation approved' },
        'approval-key-double-0002',
      ),
      requests.decide(
        staff,
        secondRequest,
        'APPROVE',
        { reason: 'Inventory allocation approved' },
        'approval-key-double-0003',
      ),
    ]);
    expect(
      doubleApprove.filter((result) => result.status === 'fulfilled'),
    ).toHaveLength(0);
    const handovers = await Promise.allSettled([
      loans.transition(staff, loanId, 'HANDOVER', 'handover-key-00000001'),
      loans.transition(staff, loanId, 'HANDOVER', 'handover-key-00000002'),
    ]);
    expect(
      handovers.filter((result) => result.status === 'fulfilled'),
    ).toHaveLength(1);
    const returns = await Promise.allSettled([
      loans.transition(staff, loanId, 'RETURN', 'return-key-0000000001'),
      loans.transition(staff, loanId, 'RETURN', 'return-key-0000000002'),
    ]);
    expect(
      returns.filter((result) => result.status === 'fulfilled'),
    ).toHaveLength(1);
    const current = await contexts.runAsPrincipalInOrganisation(
      staff,
      orgId,
      async (tx) => ({
        loan: await tx.loan.findUnique({
          where: { id: loanId },
          select: { status: true },
        }),
        device: await tx.assistiveDevice.findUnique({
          where: { id: secondDeviceId },
          select: { status: true },
        }),
      }),
    );
    expect(current.loan?.status).toBe('RETURNED');
    expect(current.device?.status).toBe('PENDING_INSPECTION');
  }, 60_000);
});
