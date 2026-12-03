# Step 5 — Workflow engine

Security baseline: OWASP ASVS 5.0.0. Prisma is 6.19.3. No schema migration is required: Step 1 provides the RLS tables, partial pending-request index, request/loan period checks, `loans_no_overlap_excl`, immutable inspection trigger, and idempotency table.

## State transition tables

| Aggregate | Current state                            | Event            | Authorized actor                     | Next state / rule                                                  |
| --------- | ---------------------------------------- | ---------------- | ------------------------------------ | ------------------------------------------------------------------ |
| Request   | PENDING                                  | approve          | ORG_STAFF, ORG_ADMIN, platform ADMIN | APPROVED; create scheduled loan and reserve device atomically      |
| Request   | PENDING                                  | reject           | ORG_STAFF, ORG_ADMIN, platform ADMIN | REJECTED                                                           |
| Request   | PENDING                                  | cancel           | requester only                       | CANCELLED                                                          |
| Request   | PENDING                                  | expire           | system worker                        | EXPIRED; only due requests, max 100 each run                       |
| Loan      | SCHEDULED                                | handover         | ORG_STAFF, ORG_ADMIN, platform ADMIN | ACTIVE; device ON_LOAN                                             |
| Loan      | SCHEDULED                                | cancel           | ORG_ADMIN, platform ADMIN            | CANCELLED; device AVAILABLE                                        |
| Loan      | ACTIVE                                   | return           | ORG_STAFF, ORG_ADMIN, platform ADMIN | RETURNED; device PENDING_INSPECTION                                |
| Device    | AVAILABLE                                | approve          | ORG_STAFF, ORG_ADMIN, platform ADMIN | RESERVED; reject approval if condition is below configured minimum |
| Device    | RESERVED                                 | loan cancel      | ORG_ADMIN, platform ADMIN            | AVAILABLE                                                          |
| Device    | RESERVED                                 | handover         | ORG_STAFF, ORG_ADMIN, platform ADMIN | ON_LOAN                                                            |
| Device    | ON_LOAN                                  | return           | ORG_STAFF, ORG_ADMIN, platform ADMIN | PENDING_INSPECTION                                                 |
| Device    | PENDING_INSPECTION, IN_REPAIR, AVAILABLE | inspect: RESTOCK | ORG_STAFF, ORG_ADMIN, platform ADMIN | AVAILABLE only when sanitised and grade EXCELLENT/GOOD/FAIR        |
| Device    | PENDING_INSPECTION, IN_REPAIR, AVAILABLE | inspect: REPAIR  | ORG_STAFF, ORG_ADMIN, platform ADMIN | IN_REPAIR; required for POOR and allowed for UNSAFE                |
| Device    | PENDING_INSPECTION, IN_REPAIR, AVAILABLE | inspect: RETIRE  | ORG_STAFF, ORG_ADMIN, platform ADMIN | RETIRED; terminal                                                  |

The three machine functions are pure and return typed `DomainException`s for invalid state/actor/event tuples. They are in `src/requests/request.machine.ts`, `src/loans/loan.machine.ts`, and `src/devices/device.machine.ts`.

```mermaid
stateDiagram-v2
  [*] --> PENDING
  PENDING --> APPROVED: staff/admin approve
  PENDING --> REJECTED: staff/admin reject
  PENDING --> CANCELLED: requester cancel
  PENDING --> EXPIRED: bounded expiry worker
```

```mermaid
stateDiagram-v2
  [*] --> SCHEDULED
  SCHEDULED --> ACTIVE: handover
  SCHEDULED --> CANCELLED: org admin cancel
  ACTIVE --> RETURNED: return
```

```mermaid
stateDiagram-v2
  [*] --> AVAILABLE
  AVAILABLE --> RESERVED: approve
  RESERVED --> AVAILABLE: loan cancel
  RESERVED --> ON_LOAN: handover
  ON_LOAN --> PENDING_INSPECTION: return
  PENDING_INSPECTION --> AVAILABLE: sanitised restock, usable grade
  PENDING_INSPECTION --> IN_REPAIR: repair / poor / unsafe
  PENDING_INSPECTION --> RETIRED: retire
  IN_REPAIR --> AVAILABLE: sanitised restock, usable grade
  IN_REPAIR --> IN_REPAIR: repair / poor / unsafe
  IN_REPAIR --> RETIRED: retire
  AVAILABLE --> IN_REPAIR: inspection finding
  AVAILABLE --> RETIRED: inspection finding
```

## Authorization matrix

| Operation                               | USER/requester | ORG_STAFF      | ORG_ADMIN      | Platform ADMIN |
| --------------------------------------- | -------------- | -------------- | -------------- | -------------- |
| Create request, list own requests/loans | ✓              | ✓              | ✓              | ✓              |
| Read org requests/loans                 | —              | ✓              | ✓              | ✓              |
| Read request detail                     | own only       | own org        | own org        | ✓              |
| Cancel pending request                  | own only       | requester only | requester only | requester only |
| Approve/reject request                  | —              | own org        | own org        | ✓              |
| Handover/return scheduled/active loan   | —              | own org        | own org        | ✓              |
| Cancel scheduled loan                   | —              | —              | own org        | ✓              |
| Inspect and disposition device          | —              | own org        | own org        | ✓              |

The requester may update their own request under the database RLS policy, so cancel is the only requester update exposed by the service; the request machine rejects requester approve/reject events. Every `:id` operation additionally checks requester or tenant ownership and returns 404 for foreign rows.

## Concurrency, idempotency, and privacy

Approve, handover, return, loan cancel, and inspection lock the device first with parameterized `SELECT ... FOR UPDATE`, then request, then loan. `FOR UPDATE` is used to make conflicting writers wait on a single inventory row before reading/updating its state; all code paths use device → request → loan lock order. `DbContextService.withRetry` retries Prisma serialization/deadlock errors (40001/40P01). Approval also checks AVAILABLE under that lock and creates a SCHEDULED loan; `loans_no_overlap_excl` independently rejects overlapping `[startsAt,dueAt)` ranges. SQLSTATE 23P01 and unique conflicts map to HTTP 409.

Request duration, lead time, past tolerance and per-user open cap are configured by `REQUEST_MIN_DURATION_MINUTES`, `REQUEST_MAX_DURATION_DAYS`, `REQUEST_MIN_LEAD_MINUTES`, `REQUEST_START_PAST_TOLERANCE_SECONDS`, and `REQUEST_OPEN_CAP_PER_USER`. Defaults are 30 minutes, 30 days, zero lead, 60 seconds tolerance, and five open requests. `REQUEST_APPROVAL_MINIMUM_CONDITION=FAIR` blocks POOR and UNSAFE by default. Existing `.env` files receive validated defaults; `.env.example` lists all settings.

Every create/transition requires a URL-safe `Idempotency-Key` of 16–128 characters. A user/key row is reserved with `ON CONFLICT`, and the completed safe response is committed in the same transaction as the workflow mutation. A same-key request hash replays with `Idempotency-Replayed: true`; a mismatch is 422 and an in-progress key is 409. The 24-hour expiry is enforced on reuse; cleanup is deferred to Step 6. Response-body validation rejects justification, ciphertext, email, token and password fields.

Optional request justification is encrypted by `CryptoService` using AES-256-GCM and record-bound AAD (`device_requests.justification_ciphertext`, request UUID). `POST /users/me/consents/health-data-processing` records an affirmative grant for `HEALTH_DATA_POLICY_VERSION`; DELETE withdraws it and clears stored justification ciphertext in the same transaction. Submission and decryption require that consent to remain active. Request lists and idempotency responses never include justification. Request detail returns it only to its requester or owning tenant staff/admin and writes an audit record in the same transaction as decryption. Decrypt failures return a generic 500 after committing the sensitive-read audit. Decision reasons and inspection notes are length-limited and reject explicit clinical terms; this lexical check cannot guarantee arbitrary prose is non-clinical.

The `DomainEventPort` is called through the transaction after-commit hook with ID-only payloads for `request.created`, `request.approved`, `request.rejected`, `loan.handed_over`, `loan.returned`, and `device.inspected`. The current adapter is intentionally a no-delivery stub; Step 6 binds BullMQ.

## Tests and verification

Unit coverage exhaustively iterates state/event/actor tuples for all three machines; it also covers inspection rules, DTO mass-assignment and timezone rejection, idempotency validation/replay/mismatch/in-progress/sensitive-response rejection, pagination and utility behavior. `test/workflow-database.e2e-spec.ts` covers verified-organisation device RLS and SQLSTATE 23P01. `test/workflow-concurrency.e2e-spec.ts` covers requester/foreign-tenant denial, encrypted justification visibility, 20 concurrent approvals for one device, double approval, handover and return. Testcontainers could not start because no container runtime is available, so these database tests were not executed.

```sh
npx prisma validate
npm run build
npm run lint
npm test -- --runInBand
npm run test:e2e -- --runInBand
```

## References

- [OWASP ASVS 5.0.0](https://asvs.owasp.org/downloads/)
- [PostgreSQL 16 explicit locking](https://www.postgresql.org/docs/16/explicit-locking.html)
- [PostgreSQL 16 constraints and exclusion constraints](https://www.postgresql.org/docs/16/ddl-constraints.html)
- [Prisma ORM 6 transactions](https://www.prisma.io/docs/orm/v6/prisma-client/queries/transactions)
