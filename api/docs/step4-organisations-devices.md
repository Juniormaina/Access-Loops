# Step 4 — Organisations, membership, users, categories, devices

Security verification baseline: OWASP ASVS 5.0.0 (same baseline as Step 3).

## Routes and access

- `POST /organisations` bootstraps a pending tenant and its creator as `ORG_ADMIN` in one RLS transaction.
- `GET /organisations` and `GET /organisations/:id` allow optional authentication; anonymous responses contain verified, non-deleted public fields only. Platform admins may filter the list by verification status.
- `PATCH /organisations/:id` is organization-admin only. Verification decisions are platform-admin only and accept reason codes, not free text.
- Membership reads and changes, invitation creation, and active-org inventory writes bind the route tenant to a DB-verified membership. Membership mutations lock the organisation row before counting admins.
- Invitations store SHA-256 digests only. The generated token is returned to the caller once; the notification queue receives only the invitation id. Acceptance binds the supplied token's org id, caller identity, invitation email digest, expiration and pending state.
- `/users/me` supports profile read/update, account soft deletion, and bounded basic export. Account deletion refuses while an active loan exists and revokes refresh tokens. Admin status changes revoke sessions when suspending.
- `/categories` returns active seed-managed rows only.
- Device routes separate public discovery fields from tenant inventory fields. The active org must be verified for device creation. Descriptive updates cannot change status, grade, category or asset tag. Soft deletion checks status and open requests/loans.

All write paths use `DbContextService`, parameterized Prisma queries, and append-only audit insertion in the same transaction. Request DTOs are globally whitelisted and reject unknown properties.

## Database changes and operations

`prisma/migrations/20261202130000_step4_organisations_devices/migration.sql` creates the invitation table, constraints, RLS and restricted grants; it also replaces the cross-tenant device discovery policy with an `EXISTS` check for a verified, non-deleted organisation. `prisma/rollback/20261202130000_step4_organisations_devices.sql` is a manual rollback and deleting it discards outstanding invitations.

The policy's per-row organisation lookup may add work to discovery queries. The organisation primary key supports the lookup, but the query plan and cost are UNVERIFIED without `EXPLAIN (ANALYZE, BUFFERS)` against representative Supabase data. Verify plans and latency after deployment.

Optional, admin-provisioned search enhancement is in `prisma/optional/20261202130100_pg_trgm.sql`; it provisions `pg_trgm` separately from Prisma migrations and creates GIN trigram indexes on device name and description. The rollback drops those indexes but intentionally leaves the extension, which may be shared.

## Tests and limitations

Unit tests cover permission grants, escaped LIKE wildcard characters, pagination cap and malformed cursor handling. PostgreSQL RLS, invitation lifecycle, last-admin concurrency, endpoint IDOR and soft-delete visibility e2e scenarios remain required. In this environment Testcontainers could not find a container runtime, so those database tests were not executed. No migration was applied to the configured application database.

## References

- [OWASP Multi-Tenant Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html)
- [ISO 3166 country codes](https://www.iso.org/iso-3166-country-codes.html)
- [Prisma filtering and sorting](https://www.prisma.io/docs/orm/v6/prisma-client/queries/filtering-and-sorting)
- [PostgreSQL `pg_trgm`](https://www.postgresql.org/docs/current/pgtrgm.html)
- [NestJS queues](https://docs.nestjs.com/techniques/queues)

## Commands

```sh
npx prisma validate
npx prisma migrate deploy
npm run build
npm run lint
npm test -- --runInBand
npm run test:e2e -- --runInBand
```
