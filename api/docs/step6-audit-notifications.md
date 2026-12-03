# Step 6: audit, consent, notifications, and maintenance

Security baseline: OWASP ASVS 5.0.0 (project contract). This implementation does not claim legal compliance.

## Audit API

- `GET /api/v1/org/audit-logs` requires `ORG_ADMIN` and `audit:read`; it is restricted to the active organisation's chain.
- `GET /api/v1/admin/audit-logs` requires platform `ADMIN`. It defaults to the `platform` chain; admins can select a chain with `chainKey`.
- Both support `action`, `entityType`, `actor`, `from`, `to`, `limit` (1–100), and `cursor` (the last returned `chainSeq`, descending keyset order). BigInt `id` and `chainSeq` values are decimal strings. Metadata is filtered by the audit operational allow-list.
- `GET /api/v1/org/audit-logs/verify` and `GET /api/v1/admin/audit-logs/verify` accept `fromSeq` and `limit` (1–1000), and return the first broken sequence and next sequence. The SQL verifier uses the database trigger's exact `jsonb::text`, UTC millisecond timestamp formatting, and SHA-256 input order. The verifier is bounded by `limit`; callers continue from `nextSeq`.
- Scheduled verification stores per-chain sequence cursors and a chain-key page cursor. It checks up to 100 chains × 1,000 rows per run and reports a first broken link without modifying audit data.

## Consent, sensitive reads, and retention

- `POST /api/v1/consents` accepts `{ "purpose": "HEALTH_DATA_PROCESSING", "policyVersion": "<current version>" }`. `TERMS_OF_SERVICE` and `PRIVACY_NOTICE` are also accepted only at their configured current versions.
- `POST /api/v1/consents/:purpose/withdraw` records withdrawal. Health-data withdrawal immediately nulls request justification ciphertext and key identifiers in the same transaction; no future request can process justification without current consent. `GET /api/v1/consents/me` returns at most 100 consent records.
- `@RequiresConsent('HEALTH_DATA_PROCESSING')` documents the request route gate. The service requires consent only when a justification is supplied. Justification responses carry an `@AuditRead` metadata-only audit entry; the interceptor never records response content.
- `RETENTION_JUSTIFICATION_DAYS` defaults to 365. A bounded job nulls ciphertext after the associated loan has been returned for at least that many days. This is a configurable technical default, not a legal retention determination.
- `ErasureService.eraseUser(userId)` calls a narrowly scoped `SECURITY DEFINER` function using a separate `ERASURE_DATABASE_URL`; it anonymises profile identifiers, replaces password hash with a fresh random Argon2id hash, clears MFA material, revokes refresh tokens, and appends an identifier-only audit event. The migration creates `accessloop_erasure NOLOGIN`; a DBA must provision a separately controlled `accessloop_erasure_runtime` login and grant it membership/EXECUTE access. The application runtime role does not receive table update or delete rights through this path. Do not point this URL at `DIRECT_URL`.
- Audit rows keep identifiers and operational metadata only. Identifier retention and lawful basis still require LEGAL REVIEW for POPIA, Kenya Data Protection Act 2019, Nigeria NDPA 2023, and Ghana Data Protection Act 2012.

## Queue and worker

- Queue name: `notifications`; API and worker share Redis configuration. Production configuration requires `rediss:` plus an authentication secret.
- Notifications contain only `{ type, recipientUserId, entityId, locale }`. Queue job IDs contain a SHA-256 digest of identifiers. The worker resolves an active recipient email at send time in audited system context; `EmailChannel` only logs a masked address and does not send mail. SMS and WhatsApp remain interfaces only.
- Producer depth defaults to 10,000 (`NOTIFICATION_QUEUE_MAX_DEPTH`); enqueue operations have a 2-second bound, and enqueue failures are logged without failing a committed request. Jobs use concurrency 5, a 30-per-minute worker limiter, five exponential attempts, one stalled retry, 1 KiB payload cap, and completed/failed retention by both count and age.
- Run the independent worker after building with `npm run start:worker`. Nest's BullMQ explorer closes workers during application-context shutdown and waits for in-flight work. Redis must be provisioned with TLS/authentication in production.
- BullMQ 6.7.10 uses `Queue.upsertJobScheduler(id, repeatOptions, jobTemplate)`; legacy `repeat` options were removed in v6. Schedulers use stable IDs and job-level locks. PostgreSQL advisory transaction locks additionally protect bounded maintenance task execution.
- Scheduled work: pending request expiry, due-soon/overdue reminders, expired refresh/idempotency cleanup, audit verification, chain-head export, bounded KEK re-wrap, and justification retention. Notification Redis failures are non-fatal to the API transaction.

## Chain-head export

- Each exported `{ chainKey, chainSeq, rowHash, timestamp }` is signed with HMAC-SHA-256 using `CHAIN_HEAD_HMAC_KEY_BASE64`; when omitted the validator derives a domain-separated key from the configured KEK.
- `FileChainHeadSink` appends mode-0600 JSONL snapshots. `S3ChainHeadSink` is deliberately an adapter stub. Provider endpoint, credentials, Object Lock configuration, retention mode, legal hold, and WORM semantics are UNVERIFIED; configure and test those at the storage provider before relying on external immutability.

## Migrations and rollback

1. `20261203100000_step6_audit_verify` adds `audit_verify_chain(text,bigint,integer)`, revokes PUBLIC execution, and grants execution to `accessloop_app`.
2. `20261203103000_step6_retention_erasure` adds reminder timestamps, verification/export cursors, and the controlled erasure group/function.
3. Apply with the migration owner using `npm run db:migrate:deploy`; never run migrations at API startup. The migration role needs permission to create a role for `accessloop_erasure`.
4. Manual rollback scripts are beside each migration. Stop worker/API maintenance routes and remove any runtime membership grant before applying the erasure rollback. Dropping cursor/reminder state is safe only after jobs are disabled.

## Operational and legal review

- S3-compatible provider details/Object Lock and any WORM guarantee are UNVERIFIED.
- The 365-day default is not a jurisdiction-specific legal retention period. Obtain LEGAL REVIEW for POPIA, Kenya DPA 2019, Nigeria NDPA 2023, and Ghana DPA 2012 before production retention/erasure policy is approved.
- Environment key provider supports one current and one previous KEK. Keep the previous key available until every stored envelope has been rewrapped and verified; production KMS/Vault adapters remain deployment-specific.
- PostgreSQL 16 provides the native `sha256(bytea)` function used by the existing trigger and verifier: [PostgreSQL 16 binary string functions](https://www.postgresql.org/docs/16/functions-binarystring.html).
- BullMQ v6 scheduler behavior: [BullMQ Job Schedulers](https://docs.bullmq.io/guide/job-schedulers) and [v6 removed legacy repeat API](https://docs.bullmq.io/guide/jobs/repeatable).

## Verification

Run `npm run build`, `npm run lint`, `npm test -- --runInBand`, `npx prisma validate`, and `npm run test:e2e -- --runInBand` from `api/`. E2E exercises real SQL migrations, trigger verification/tampering, and erasure. The current environment has no Testcontainers runtime; report e2e as not executed until Docker or another supported runtime is available.
