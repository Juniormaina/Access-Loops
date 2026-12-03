import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { createTestDb, type TestDatabase } from './create-test-db.js';

describe('workflow PostgreSQL constraints and discovery RLS', () => {
  let database: TestDatabase;
  let owner: Client;
  let app: Client;
  const userId = randomUUID();
  const verifiedOrgId = randomUUID();
  const pendingOrgId = randomUUID();
  const categoryId = randomUUID();
  const verifiedDeviceId = randomUUID();
  const pendingDeviceId = randomUUID();
  const firstRequestId = randomUUID();
  const secondRequestId = randomUUID();
  const requestStart = new Date(Date.now() + 60_000);
  const requestDue = new Date(Date.now() + 3_600_000);

  beforeAll(async () => {
    database = await createTestDb();
    owner = new Client({
      connectionString: database.container.getConnectionUri(),
    });
    app = new Client({ connectionString: database.appDatabaseUrl });
    await owner.connect();
    await app.connect();
    const now = new Date();
    await owner.query(
      `INSERT INTO users (id,email,full_name,updated_at) VALUES ($1,'workflow@example.test','Workflow User',$2)`,
      [userId, now],
    );
    await owner.query(
      `INSERT INTO organisations (id,name,type,country_code,verification_status,updated_at) VALUES ($1,'Verified Org','NGO','KE','VERIFIED',$3),($2,'Pending Org','NGO','KE','PENDING',$3)`,
      [verifiedOrgId, pendingOrgId, now],
    );
    await owner.query(
      `INSERT INTO device_categories (id,name) VALUES ($1,'Wheelchair')`,
      [categoryId],
    );
    await owner.query(
      `INSERT INTO assistive_devices (id,asset_tag,name,category_id,organisation_id,updated_at) VALUES ($1,'V-1','Verified item',$3,$4,$6),($2,'P-1','Pending item',$3,$5,$6)`,
      [
        verifiedDeviceId,
        pendingDeviceId,
        categoryId,
        verifiedOrgId,
        pendingOrgId,
        now,
      ],
    );
  }, 120_000);

  afterAll(async () => {
    await app?.end();
    await owner?.end();
    await database?.close();
  });

  it('hides available devices owned by unverified organisations from other tenants', async () => {
    await app.query('BEGIN');
    await app.query(`SELECT set_config('app.user_id',$1,true)`, [userId]);
    const result = await app.query<{ id: string }>(
      `SELECT id FROM assistive_devices WHERE status='AVAILABLE' AND deleted_at IS NULL`,
    );
    await app.query('COMMIT');
    expect(result.rows.map((row) => row.id)).toEqual([verifiedDeviceId]);
  });

  it('the database exclusion constraint rejects overlapping scheduled loans with SQLSTATE 23P01', async () => {
    const now = new Date();
    await owner.query(
      `INSERT INTO device_requests (id,user_id,device_id,organisation_id,requested_starts_at,requested_due_at,updated_at,status) VALUES ($1,$2,$3,$4,$5,$6,$7,'PENDING'),($8,$2,$3,$4,$5,$6,$7,'REJECTED')`,
      [
        firstRequestId,
        userId,
        verifiedDeviceId,
        verifiedOrgId,
        requestStart,
        requestDue,
        now,
        secondRequestId,
      ],
    );
    await owner.query(
      `INSERT INTO loans (id,request_id,device_id,organisation_id,borrower_id,starts_at,due_at,updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [
        randomUUID(),
        firstRequestId,
        verifiedDeviceId,
        verifiedOrgId,
        userId,
        requestStart,
        requestDue,
        now,
      ],
    );
    await expect(
      owner.query(
        `INSERT INTO loans (id,request_id,device_id,organisation_id,borrower_id,starts_at,due_at,updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          randomUUID(),
          secondRequestId,
          verifiedDeviceId,
          verifiedOrgId,
          userId,
          requestStart,
          requestDue,
          now,
        ],
      ),
    ).rejects.toMatchObject({ code: '23P01' });
  });
});
