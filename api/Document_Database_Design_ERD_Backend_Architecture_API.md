# CORE BACKEND LOGIC & DATABASE DESIGN, ERD ARCHITECTURE & API DOCUMENTATION

# AccessLoop Phase 1 Backend Design

**Status:** describes the implementation currently present under `api/` and `api/prisma/` as reviewed on 3 December 2026. This is an implementation reference, not a claim that every deployment control has been configured or independently security certified.

## 1. Phase 1 scope

Phase 1 supports platform accounts, organisation tenancy and membership, organisation-owned mobility-aid inventory, device requests, approval and loan custody, return inspection and restocking/retirement, consent records, audit history, and bounded notification jobs. It does not process payments or provide repair-provider matching, repair tickets, or SMS/WhatsApp delivery.

The API is a modular NestJS monolith backed by PostgreSQL through Prisma. Redis and BullMQ are used for bounded asynchronous notification and maintenance work. The implementation uses Prisma Client 6.19.3, NestJS 12.x, TypeScript 6.x, PostgreSQL migrations, Argon2, and JOSE; the package manifest contains semver ranges and the lockfile pins resolved packages. Deployments should consult `api/package-lock.json` for exact resolved versions.

## 2. Database design

All persisted identifiers are UUIDs except audit sequence ids (`BigInt`). Timestamps use PostgreSQL `timestamptz(3)`. Money-like maintenance cost uses `Decimal(12,2)` and optional ISO currency code. Emails are normalized to lowercase by the auth service and uniquely stored. User-facing records use `deletedAt` where soft deletion is appropriate.

### Entities

| Entity | Purpose and important constraints |
| --- | --- |
| `User` | Normalized unique email, profile, `PlatformRole` (`USER`, `ADMIN`), status, soft deletion. |
| `UserCredential` | Separate password hash and lockout/MFA-ready data; password hash is Argon2id encoded. One-to-one with user. |
| `RefreshToken` | SHA-256 token digest, family id, expiry, revocation and replacement link for rotation/reuse detection. |
| `Organisation` | Tenant identity, type, verification status, public profile, soft deletion. |
| `OrganisationMember` | Unique user/organisation membership with `ORG_ADMIN` or `ORG_STAFF` role. |
| `OrganisationInvitation` | One-time invitation with token/email digests, role, expiry and accept/revoke timestamps. |
| `DeviceCategory` | Seed-managed active mobility-aid taxonomy. Inactive categories reject new inventory. |
| `AssistiveDevice` | Tenant-owned asset with organisation-unique, non-reusable asset tag, category, lifecycle status and condition grade. |
| `DeviceRequest` | Borrower request, requested date range, approval status and optional encrypted justification; bound to the device's tenant. |
| `Loan` | Custody period created from exactly one approved request; tracks scheduled/active/returned/cancelled lifecycle. |
| `DeviceInspection` | Immutable condition grade and sanitisation checklist associated with the device and optionally a loan. |
| `ConsentRecord` | Versioned grant/withdrawal for terms, privacy notice and health-data processing. |
| `AuditLog` | Append-only operational events with per-tenant/platform sequence and hash chain. Contains identifiers and minimal metadata, not sensitive free text. |
| `IdempotencyKey` | User-scoped key, method/path/body digest, state and cached response for safe retries of state-changing requests. |
| `MaintenanceRecord` | Existing basic device maintenance/cost history; not a repair ticket or repair marketplace workflow. |
| `ServiceProvider` | Existing profile association retained for compatibility; Phase 1 does not implement provider discovery or repair matching. |

`DeviceBooking` is not retained as a parallel workflow aggregate. `DeviceRequest` records intent/decision and `Loan` records approved custody; one request can create at most one loan. This avoids two sources of truth for the same booking lifecycle.

### Entity relationship diagram

```mermaid
erDiagram
  USER ||--o| USER_CREDENTIAL : has
  USER ||--o{ REFRESH_TOKEN : owns
  USER ||--o{ ORGANISATION_MEMBER : joins
  ORGANISATION ||--o{ ORGANISATION_MEMBER : contains
  ORGANISATION ||--o{ ORGANISATION_INVITATION : invites
  USER ||--o{ ORGANISATION_INVITATION : creates
  ORGANISATION ||--o{ ASSISTIVE_DEVICE : owns
  DEVICE_CATEGORY ||--o{ ASSISTIVE_DEVICE : classifies
  USER ||--o{ DEVICE_REQUEST : requests
  ASSISTIVE_DEVICE ||--o{ DEVICE_REQUEST : requested_for
  DEVICE_REQUEST ||--o| LOAN : approves_into
  USER ||--o{ LOAN : borrows
  ASSISTIVE_DEVICE ||--o{ LOAN : custody_history
  ASSISTIVE_DEVICE ||--o{ DEVICE_INSPECTION : inspected
  LOAN o|--o{ DEVICE_INSPECTION : return_inspection
  USER ||--o{ DEVICE_INSPECTION : inspects
  USER ||--o{ CONSENT_RECORD : records
  USER ||--o{ IDEMPOTENCY_KEY : owns
  ORGANISATION o|--o{ AUDIT_LOG : audit_chain
```

### Lifecycle enums

- `RequestStatus`: `PENDING → APPROVED | REJECTED | CANCELLED | EXPIRED`.
- `LoanStatus`: `SCHEDULED → ACTIVE → RETURNED`, with `SCHEDULED → CANCELLED`.
- `DeviceStatus`: `AVAILABLE → RESERVED → ON_LOAN → PENDING_INSPECTION`; inspection can make it `AVAILABLE`, `IN_REPAIR`, or terminal `RETIRED`.
- `ConditionGrade`: `EXCELLENT`, `GOOD`, `FAIR`, `POOR`, `UNSAFE`.
- `OrganisationVerificationStatus`: `PENDING`, `VERIFIED`, `REJECTED`, `SUSPENDED`.

State transitions are centralized in request, loan and device machine functions and applied in database transactions. Approval serializes the request/device workflow; the database also has a partial uniqueness rule preventing concurrent pending requests for a device and a PostgreSQL exclusion constraint on loan time ranges (`tstzrange(starts_at, due_at, '[)')`) using `btree_gist`. The half-open range allows a new loan to start exactly when a prior one ends. Service checks provide useful errors; database constraints remain the final race-condition guard.

## 3. Tenancy, isolation, and data protection

The request context wrapper opens an interactive Prisma transaction and sets user, active organisation, platform-admin and request-id values using transaction-local PostgreSQL `set_config(..., true)`. Tenant-aware repositories receive that transaction client explicitly. Transaction-local settings are cleared on commit/rollback, preventing identity context from carrying over when pooled connections are reused. Do not issue session-level `SET` for tenant identity. Keep transactions short and do not perform network calls inside retryable transactions.

SQL migrations enable RLS and define policies on user credentials, refresh tokens, consents, organisations/memberships, inventory, requests, loans, inspections, audit, idempotency, maintenance and service-provider tables. Tenant ownership is additionally tied by composite foreign keys where applicable. The runtime DB role must not own protected tables, be superuser, or have `BYPASSRLS`; startup checks enforce this boundary. Use a transaction pooler, bounded connection limits and `DIRECT_URL` only for migrations. Verify the actual pooler mode and prepared-statement compatibility before deployment.

Health-related request justification is envelope-encrypted using AES-256-GCM with record-bound AAD, per-record data keys and wrapped keys. The environment key provider is intended for development/test; production requires a KMS/Vault implementation, key retention and rotation operations. Sensitive-record reads are audited. Retention defaults in code are technical defaults, not legal retention determinations.

Legal review is required for processing basis, consent validity, cross-border transfers, retention and deletion under relevant laws, including Kenya Data Protection Act 2019, Nigeria NDPA 2023 and South Africa POPIA. This document is not legal advice.

## 4. Backend architecture

```mermaid
flowchart LR
  HTTP[HTTP client] --> N[NestJS controllers / DTO validation]
  N --> G[Global auth, permission, consent and rate-limit guards]
  G --> S[Application services and state machines]
  S --> R[Repositories]
  R --> TX[DbContextService transaction + tenant context]
  TX --> DB[(PostgreSQL / Prisma)]
  S --> Q[Notification event adapter]
  Q --> REDIS[(Redis / BullMQ)]
  REDIS --> W[Bounded worker processors]
  S --> A[Audit service]
  A --> DB
```

Modules are separated by domain: `auth`, `users`, `organisations`, `categories`, `devices`, `requests`, `loans`, `inspections`, `audit`, `consents`, `notifications`, `health`, `common`, `prisma`, and `crypto`. Controllers handle HTTP input/output; services enforce business rules and state transitions; repositories own Prisma queries. A single injectable `PrismaService` owns the client lifecycle. DTOs are validated at the boundary; global validation rejects unknown fields. Errors use a stable response envelope without stack traces. Request IDs are propagated into logs and audit events.

Auth uses Argon2id (19,456 KiB memory, two iterations, one lane, 32-byte output), short-lived HS256 access JWTs with issuer/audience/expiry checks, and rotating opaque refresh tokens stored only as digests. Login uses generic failure messages and progressive lockout; throttling uses Redis-backed coordination. Cookies are Secure, HttpOnly and SameSite=Strict, with Origin/custom-header checks on refresh/logout. MFA has a ready seam but is not yet enforced or implemented for privileged roles.

State-changing routes use `Idempotency-Key`; payload digest mismatch is rejected and completed response replay is supported. Requests/loans/devices update with audit entries in transaction. Notification jobs have bounded payload/depth, concurrency, retry and retention settings; they are not the source of truth for domain state.

## 5. API surface

The API global prefix is `/api/v1`. JSON DTOs are validated; authenticated routes derive user/tenant identity from the principal, not from caller-supplied ownership fields. State-changing workflow routes accept `Idempotency-Key`. Pagination uses bounded limit/cursor inputs.

| Method and path | Purpose / access |
| --- | --- |
| `POST /auth/register`, `POST /auth/login` | Register/authenticate; refresh cookie is set. |
| `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/logout-all` | Rotate or revoke sessions. |
| `POST /auth/password/change`, `POST /auth/password/forgot`, `POST /auth/password/reset` | Change password; recovery request is generic stub and reset is disabled. |
| `POST /auth/switch-org`, `GET /auth/me` | Select a verified membership context and inspect current identity. |
| `POST /organisations`, `GET /organisations`, `GET /organisations/:id`, `PATCH /organisations/:id` | Tenant creation and organisation profile/discovery. Public views expose verified, non-deleted fields only. |
| `POST /admin/organisations/:id/verification` | Platform-admin verification decision. |
| `GET /organisations/:id/members`, `PATCH/DELETE /organisations/:id/members/:memberId` | Tenant-admin membership management. |
| `POST /organisations/:id/invitations`, `POST /organisations/invitations/accept` | Create and accept one-time invitations. |
| `GET/PATCH/DELETE /users/me`, `GET /users/me/export`, `PATCH /users/admin/:id/status` | Profile, self-service deletion/export, and platform status control. |
| `GET/POST /consents`, `GET /consents/me`, `POST /consents/:purpose/withdraw` | Versioned consent grant, listing and withdrawal. Health-data request creation requires active consent. |
| `GET /categories` | List active mobility-aid categories. |
| `POST /devices`, `GET /devices`, `GET /devices/:id`, `GET /org/devices`, `PATCH/DELETE /devices/:id` | Discover inventory and manage devices in active tenant. Delete is soft retirement subject to open-workflow checks. |
| `POST /requests`, `GET /requests`, `GET /requests/:id`, `POST /requests/:id/cancel` | Create/list/read own requests and cancel pending request. |
| `GET /org/requests`, `POST /requests/:id/approve`, `POST /requests/:id/reject` | Tenant staff/admin review and decision. Approval creates scheduled loan atomically. |
| `GET /loans`, `GET /org/loans`, `POST /loans/:id/handover`, `POST /loans/:id/return`, `POST /loans/:id/cancel` | Borrower/org loan views and custody transitions. |
| `POST /devices/:id/inspections` | Tenant staff inspection with condition and sanitisation checklist; enables restock/repair/retire outcome. |
| `GET /org/audit-logs`, `GET /admin/audit-logs`, corresponding `/verify` routes | Tenant-admin/platform-admin audit browsing and bounded chain verification. |
| `GET /health/live`, `GET /health/ready` | Liveness/readiness checks. |

Authorization is deny-by-default with permission metadata and a guard that reloads current user status, session, active membership and roles. Platform role is not trusted from JWT claims. Tenant queries are scoped by active organisation and object ownership checks. `USER` can act only on their own requests/loans/profile; `ORG_STAFF` can operate inventory and process requests/loans/inspections in the active organisation; `ORG_ADMIN` additionally manages organisation membership and reads tenant audit; platform `ADMIN` performs platform verification and administration. Exact grants are defined in `api/src/auth/permissions.ts` and route decorators.

## 6. Operational guarantees and known limits

- PostgreSQL migrations include tenant policies, exclusion/uniqueness checks, audit-chain triggers and immutable inspection controls. The corresponding database behavior is exercised by repository e2e tests when a supported PostgreSQL/Testcontainers runtime is available; test execution is environment-dependent.
- `PrismaService` checks restricted database role attributes at startup. Provision runtime and migration roles separately; API must not run migrations at startup.
- Redis/BullMQ failure does not roll back already committed domain changes. Reliable delivery across process failure needs a transactional outbox; current enqueue behavior is bounded and failure is logged.
- Health endpoints cover liveness/readiness; detailed heap and event-loop metrics, deployment dashboards, alert thresholds, proxy trust configuration and production rate-limit tuning must be verified in the target environment.
- MFA enrollment/verification is not complete. Recovery token issuance and password reset are not implemented. Account registration still distinguishes duplicate-email conflict; throttling mitigates but does not eliminate enumeration.
- Production KMS/Vault adapter, key rotation operations, external immutable audit storage, and actual pooler configuration are deployment items, not guaranteed by this code alone.
- Confirm production settings for HTTPS/HSTS and trusted proxy, CORS allow-list, request-size/time limits, Redis availability, DB pool sizing, backup/restore and secret management.

## 7. Trade-offs

| Choice | Benefit | Cost or limitation |
| --- | --- | --- |
| Modular monolith | One deployable transaction boundary and simpler early operations. | Modules need clear ownership as the codebase grows; independent scaling is limited. |
| Explicit transaction client passing | Makes RLS context and transaction ownership visible to repositories. | More plumbing in service/repository signatures. |
| PostgreSQL RLS plus service checks | Database backstop for tenant isolation and useful application errors. | Policies and runtime role grants are operationally sensitive; privileged DB roles can bypass the boundary. |
| Request and Loan as separate records | Preserves decision history while modeling actual custody separately. | Approval must atomically create both records and keep state transitions coordinated. |
| Exclusion constraint plus app check | Prevents overlapping device loans under concurrent requests. | Requires `btree_gist` and PostgreSQL migration support; conflict errors need domain mapping. |
| Append-only hash-chained audit | Detects alteration/deletion within a chain and records important actions. | Hash chaining alone does not prevent a sufficiently privileged operator from rewriting the full chain; external signed chain-head storage is needed for stronger tamper evidence. |
| Soft deletion | Preserves referential and audit history. | Requires every user-facing read to filter deleted records and a separately governed erasure process. |
| Async notifications | Keeps request latency independent of delivery providers and enables retries. | Queue enqueue is not yet a transactional outbox, so a committed event can be lost during a failure window. |
| Conservative mobility-only inventory | Keeps Phase 1 validation and inspection workflow focused. | Other assistive technology categories require taxonomy and workflow expansion. |

## UPCOMING FEATURES

- MFA enrollment and enforcement for organisation staff/admins and platform admins.
- Account recovery token delivery and password reset.
- Transactional outbox for durable post-commit notifications.
- Production KMS/Vault integration, managed key rotation and external audit chain-head storage.
- Repair tickets, verified technician marketplace and repair-provider workflows.
- Payment, rental billing and reconciliation.
- SMS/WhatsApp/email delivery adapters and user notification preferences.
- Broader assistive-technology categories, file/document handling and richer inspection workflows.
- Deployment-specific metrics, alerts, load-tested pool sizing, backup/restore drills, and jurisdiction-approved retention/legal policies.
