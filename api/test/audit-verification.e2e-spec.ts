import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { createTestDb, type TestDatabase } from './create-test-db.js';

describe('audit chain verification and controlled erasure SQL', () => {
  let database: TestDatabase;
  let owner: Client;
  let app: Client;
  beforeAll(async () => {
    database = await createTestDb();
    owner = new Client({ connectionString: database.container.getConnectionUri() });
    app = new Client({ connectionString: database.appDatabaseUrl });
    await owner.connect(); await app.connect();
  }, 120_000);
  afterAll(async () => { await app?.end(); await owner?.end(); await database?.close(); });

  it('verifies in bounded keyset batches and detects owner-side tampering', async () => {
    const chain = `test-${randomUUID()}`;
    for (let i = 0; i < 3; i += 1) await owner.query('INSERT INTO audit_logs(chain_key, action, entity_type, metadata) VALUES ($1,$2,$3,$4::jsonb)', [chain, 'test.event', 'test', JSON.stringify({ eventType: 'test.event' })]);
    const first = await owner.query('SELECT checked, first_broken_seq, next_seq FROM audit_verify_chain($1,1,2)', [chain]);
    expect(first.rows[0]).toMatchObject({ checked: 2, first_broken_seq: null, next_seq: '3' });
    const second = await owner.query('SELECT checked, first_broken_seq, next_seq FROM audit_verify_chain($1,3,2)', [chain]);
    expect(second.rows[0]).toMatchObject({ checked: 1, first_broken_seq: null, next_seq: '4' });
    await owner.query('ALTER TABLE audit_logs DISABLE TRIGGER audit_logs_immutable_trg');
    await owner.query('UPDATE audit_logs SET action = $2 WHERE chain_key = $1 AND chain_seq = 2', [chain, 'tampered.event']);
    await owner.query('ALTER TABLE audit_logs ENABLE TRIGGER audit_logs_immutable_trg');
    const checked = await app.query('SELECT checked, first_broken_seq, next_seq FROM audit_verify_chain($1,1,10)', [chain]);
    expect(checked.rows[0]).toMatchObject({ checked: 1, first_broken_seq: '2', next_seq: '2' });
  });

  it('anonymises user and credentials and revokes refresh tokens through the controlled function', async () => {
    const id = randomUUID(); const family = randomUUID();
    await owner.query("INSERT INTO users(id,email,full_name,updated_at) VALUES($1,'erase@example.test','Erase Me',now())", [id]);
    await owner.query("INSERT INTO user_credentials(user_id,password_hash) VALUES($1,'$argon2id$old')", [id]);
    await owner.query("INSERT INTO refresh_tokens(user_id,family_id,token_hash,expires_at) VALUES($1,$2,$3,now()+interval '1 day')", [id, family, randomUUID().replaceAll('-', '').padEnd(64, '0')]);
    await owner.query('SELECT erase_user_controlled($1,$2)', [id, '$argon2id$v=19$m=65536,t=3,p=1$replacement$not-recoverable']);
    const result = await owner.query('SELECT u.email,u.full_name,u.status,c.password_hash,c.mfa_secret_enc,t.revoked_at FROM users u JOIN user_credentials c ON c.user_id=u.id JOIN refresh_tokens t ON t.user_id=u.id WHERE u.id=$1', [id]);
    const row = result.rows[0] as Record<string, unknown>;
    expect(row).toMatchObject({ email: `erased+${id}@erased.invalid`, full_name: 'Deleted account', status: 'SUSPENDED', password_hash: '$argon2id$v=19$m=65536,t=3,p=1$replacement$not-recoverable', mfa_secret_enc: null });
    expect(row.revoked_at).not.toBeNull();
  });
});
