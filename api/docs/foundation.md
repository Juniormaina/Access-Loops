# Phase 1 foundation

## Database context design

All application reads and writes must receive `Prisma.TransactionClient` from `DbContextService.run(...)`. The wrapper starts one interactive transaction, calls parameterized `set_config(..., true)` for user, organisation, admin, and request identity, then invokes the callback. `true` makes PostgreSQL settings transaction-local, so commit and rollback clear them before a pooled connection is reused.

| Design | Benefit | Risk for this RLS contract |
|---|---|---|
| Explicit transaction passing (selected) | Call sites show which transaction owns every repository operation; repository interfaces can require the transaction client. | Requires consistent service/repository discipline. |
| `AsyncLocalStorage` | Avoids threading context through method signatures. | Hides transaction ownership and can obscure accidental work outside the transaction; not selected for DB client access. |
| Prisma query extension | Can wrap selected query operations. | An extension cannot reliably establish one transaction-local context around a group of service operations; Prisma documents query hooks and transaction examples, but the application still needs a transaction boundary. |

Prisma documents interactive transactions as callback-based transactions and warns to keep them short; it documents extensions as hooks over query operations. This implementation uses explicit passing to make that boundary visible: [interactive transactions](https://www.prisma.io/docs/orm/v6/prisma-client/queries/transactions), [query extensions](https://www.prisma.io/docs/orm/v6/prisma-client/client-extensions/query).

### Pooling

- Runtime `DATABASE_URL` must use the Supabase transaction pooler and a small `connection_limit` / bounded `pool_timeout`. Choose the Prisma pool size against the app replica count and Supabase pool capacity; the example uses 5 connections per process and a 10-second acquisition timeout as a development starting point, not a production sizing claim.
- `DIRECT_URL` is reserved for migration tooling. The API does not read it.
- Use transaction-pooler mode. Never issue session-level `SET`; identity is set only with transaction-local `set_config` inside the same interactive transaction as all tenant queries.
- Prisma uses prepared statements. Its v6 guidance says PgBouncer must use transaction mode, recommends `pgbouncer=true` below PgBouncer 1.21, recommends not setting that flag on 1.21+, and says PgBouncer's `max_prepared_statements` must be greater than zero. It separately says Supavisor can use the flag. Verify the actual Supavisor version/configuration before choosing the URL flag; **UNVERIFIED:** the deployment's pooler version and prepared-statement setting were not supplied. Prisma Migrate must use `DIRECT_URL`, never the pooler. See [Prisma v6 PgBouncer guidance](https://www.prisma.io/docs/orm/v6/prisma-client/setup-and-configuration/databases-connections/pgbouncer) and [connection management](https://www.prisma.io/docs/orm/v6/prisma-client/setup-and-configuration/databases-connections).
- `DbContextService.run` does not retry arbitrary user callbacks by itself. Use `withRetry(() => db.run(...))` around a complete, retry-safe transaction; never place network calls or external side effects inside the retried transaction.
- Post-commit callbacks run after commit and can fail after data is durable; callers must treat such failures as delivery failures and use the later outbox/queue boundary for reliable delivery.

## Database startup check

`PrismaService` performs one startup-only catalog query to verify that `current_user` is not superuser, `BYPASSRLS`, or owner of a table in `public`. This is the only application query outside `DbContextService`; it runs before traffic is accepted and does not read domain rows. `ALLOW_UNSAFE_DB_ROLE_FOR_TESTS=true` is accepted only in `NODE_ENV=test` for isolated infrastructure tests.

## Encryption

The envelope uses AES-256-GCM with independent random 32-byte DEKs, 12-byte random IVs, KEK wrapping, and AAD binding table, column, and record id. The NIST publication specifies GCM as authenticated encryption with associated data; OWASP recommends authenticated modes such as GCM and requires IV uniqueness under a key. See [NIST SP 800-38D](https://csrc.nist.gov/pubs/sp/800/38/d/final) and the [OWASP Cryptographic Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html).

`EnvKeyProvider` is for development/test only and supports one key id. Production must provide a KMS or Vault adapter that retains prior KEKs for decryption and selects one current KEK for writes. **UNVERIFIED:** no production KMS/Vault service or key-rotation operational procedure was supplied, so no provider adapter or rotation schedule is implemented here.

## Missing Step 1 migration artifacts

The committed Step 1 Prisma schema is present and validates, but `api/prisma/migrations` contains no SQL migrations. Therefore migration-backed RLS tests, connection-leak tests, audit trigger tests, and startup checks against the actual `accessloop_app` role cannot be executed yet. The schema alone does not create the helper functions, grants, policies, or audit trigger. Add the four SQL migrations before claiming tenant isolation is acceptance-tested.
