# AccessLoop: Database Design, ERD, Backend Architecture and API

*Version 0.0.1*

## 1. Purpose and scope

This document describes the Phase 1 data model, backend architecture and REST API of AccessLoop, a multi-tenant assistive technology access network. Phase 1 covers multi-tenant authentication, organisation-owned device inventory (mobility aids only), the request, approve, loan, return, inspect and restock or retire workflow, condition grading, and a tamper-evident audit log. Payments, the repair marketplace and SMS/WhatsApp delivery are out of scope, but module boundaries leave room for them.

## 2. Database design

### 2.1 Platform and conventions

| Topic | Decision |
| --- | --- |
| Engine | PostgreSQL on Supabase; local PostgreSQL 16 for development and tests |
| Access layer | Prisma ORM (`prisma-client-js`); raw SQL migrations for constraints Prisma cannot express |
| Keys | UUID primary keys, except `audit_logs` (bigint identity) |
| Naming | snake\_case tables and columns in the database, camelCase in Prisma via `@map` |
| Time | `timestamptz(3)`, stored and handled in UTC |
| Deletion | Soft delete (`deleted_at`) on user-facing entities; hard erasure only through a separate controlled role |
| Enumerations | Native PostgreSQL enum types (no free-text status columns) |
| Tenancy | Shared schema; every tenant-owned row carries `organisation_id`; isolation enforced by Row-Level Security (RLS) |
| Roles | `prisma` (owner, runs migrations and seeds) and `accessloop_app` (runtime, non-owner, no superuser, no BYPASSRLS) |
| Email | Stored lowercase and trimmed (CHECK constraint) |

### 2.2 Enumerations

| Enum | Values |
| --- | --- |
| platform\_role | USER, ADMIN |
| org\_role | ORG\_ADMIN, ORG\_STAFF |
| user\_status | ACTIVE, SUSPENDED |
| organisation\_type | HOSPITAL, REHAB\_CENTRE, NGO, SUPPLIER, OTHER |
| organisation\_verification\_status | PENDING, VERIFIED, REJECTED, SUSPENDED |
| device\_status | AVAILABLE, RESERVED, ON\_LOAN, PENDING\_INSPECTION, IN\_REPAIR, RETIRED |
| condition\_grade | EXCELLENT, GOOD, FAIR, POOR, UNSAFE |
| request\_status | PENDING, APPROVED, REJECTED, CANCELLED, EXPIRED |
| loan\_status | SCHEDULED, ACTIVE, RETURNED, CANCELLED |
| consent\_purpose | TERMS\_OF\_SERVICE, PRIVACY\_NOTICE, HEALTH\_DATA\_PROCESSING |
| idempotency\_state | IN\_PROGRESS, COMPLETED |

Overdue is not a stored status. A loan is overdue when `status = ACTIVE` and `due_at < now()`, which avoids a background job and state drift.

### 2.3 Entity dictionary

Every table also has `created_at`; most have `updated_at` (omitted below for brevity).

#### Identity

**users**

| Column | Type | Notes |
| --- | --- | --- |
| id | uuid PK |  |
| email | text, unique | CHECK: lowercase, trimmed, 3 to 254 characters |
| full\_name | text |  |
| platform\_role | platform\_role | Default USER |
| status | user\_status | Default ACTIVE |
| deleted\_at | timestamptz, null | Erasure anonymises email and name |

**user\_credentials** . Secrets sit apart from the profile because RLS cannot hide individual columns.

| Column | Type | Notes |
| --- | --- | --- |
| user\_id | uuid PK, FK users | ON DELETE CASCADE |
| password\_hash | text | Encoded argon2id hash; never a plain password |
| password\_changed\_at | timestamptz |  |
| failed\_login\_count | int | Drives progressive lockout |
| locked\_until | timestamptz, null |  |
| mfa\_secret\_enc | text, null | Envelope-encrypted TOTP secret (MFA-ready, not used in Phase 1) |
| mfa\_enabled\_at | timestamptz, null |  |

**refresh\_tokens** 

| Column | Type | Notes |
| --- | --- | --- |
| id | uuid PK |  |
| user\_id | uuid FK users | CASCADE |
| family\_id | uuid | All tokens from one login share a family (reuse detection) |
| token\_hash | text, unique | SHA-256 hex; the raw token is never stored |
| expires\_at | timestamptz |  |
| revoked\_at | timestamptz, null |  |
| replaced\_by\_id | uuid, null | Rotation chain |

**consent\_records** 

| Column | Type | Notes |
| --- | --- | --- |
| id | uuid PK |  |
| user\_id | uuid FK users | RESTRICT |
| purpose | consent\_purpose |  |
| policy\_version | text | Version of the notice the person agreed to |
| granted\_at / withdrawn\_at | timestamptz | Withdrawal keeps the row (history) |

#### Tenancy

**organisations** 

| Column | Type | Notes |
| --- | --- | --- |
| id | uuid PK |  |
| name | text |  |
| type | organisation\_type |  |
| country\_code | char(2) | ISO 3166-1 alpha-2; CHECK `^[A-Z]{2}$`; drives data-protection jurisdiction |
| registration\_number | text, null |  |
| verification\_status | enum | Default PENDING |
| verified\_at | timestamptz, null |  |
| deleted\_at | timestamptz, null |  |

**organisation\_members** . A user may belong to several organisations.

| Column | Type | Notes |
| --- | --- | --- |
| id | uuid PK |  |
| user\_id | uuid FK users | CASCADE |
| organisation\_id | uuid FK organisations | RESTRICT |
| role | org\_role |  |
|  |  | UNIQUE (user\_id, organisation\_id) |

**organisation\_invitations** Needed because RLS hides users who are not yet in an organisation, so adding a member by email would leak whether the email exists. Proposed columns: id, organisation\_id, email\_hash, role, token\_hash, expires\_at, accepted\_at, created\_by\_id. Final design is part of Step 4.

#### Inventory

**device\_categories** . Global reference data; no RLS; the app role has read-only access.

| Column | Type | Notes |
| --- | --- | --- |
| id | uuid PK |  |
| name | text, unique | Seeded: crutches, walking frames, manual wheelchairs, walking sticks |
| description | text, null |  |
| is\_active | boolean | Phase 1 gate: only active categories accept new devices |

**assistive\_devices** 

| Column | Type | Notes |
| --- | --- | --- |
| id | uuid PK |  |
| asset\_tag | text | Unique per organisation, never reused (even after soft delete) |
| name, description | text |  |
| status | device\_status | Default AVAILABLE |
| condition\_grade | condition\_grade | Default GOOD |
| category\_id | uuid FK device\_categories | RESTRICT |
| organisation\_id | uuid FK organisations | RESTRICT; mandatory tenant key |
| deleted\_at | timestamptz, null |  |
|  |  | UNIQUE (id, organisation\_id) and UNIQUE (organisation\_id, asset\_tag) |

#### Workflow

**device\_requests** . The approval record.

| Column | Type | Notes |
| --- | --- | --- |
| id | uuid PK |  |
| user\_id | uuid FK users | RESTRICT |
| device\_id, organisation\_id | uuid | Composite FK to assistive\_devices (id, organisation\_id) |
| status | request\_status | Default PENDING |
| requested\_starts\_at, requested\_due\_at | timestamptz | CHECK due > start |
| justification\_ciphertext | text, null | Possible health information, stored encrypted |
| encryption\_key\_id | text, null | Key used for the envelope |
| decided\_by\_id | uuid, null FK users | SET NULL |
| decided\_at | timestamptz, null |  |
| decision\_reason | text, null | Non-clinical text only |

**loans** . Custody of a device, created from exactly one approved request. Replaces the earlier `DeviceBooking` model.

| Column | Type | Notes |
| --- | --- | --- |
| id | uuid PK |  |
| request\_id | uuid unique FK device\_requests | RESTRICT |
| device\_id, organisation\_id | uuid | Composite FK to assistive\_devices |
| borrower\_id | uuid FK users | RESTRICT |
| status | loan\_status | Default SCHEDULED |
| starts\_at, due\_at | timestamptz | CHECK due > start |
| handed\_over\_at, returned\_at | timestamptz, null | CHECK: returned\_at is set exactly when status = RETURNED |

**device\_inspections** . Immutable condition and sanitisation record; UPDATE and DELETE are blocked by trigger.

| Column | Type | Notes |
| --- | --- | --- |
| id | uuid PK |  |
| device\_id, organisation\_id | uuid | Composite FK to assistive\_devices |
| loan\_id | uuid, null FK loans | SET NULL |
| inspector\_id | uuid FK users | RESTRICT |
| condition\_grade | condition\_grade | Grade found at inspection |
| sanitised | boolean |  |
| checklist | jsonb | DTO-validated fixed-key schema |
| notes | text, null | Non-health free text, length-capped |

#### Cross-cutting

**audit\_logs** . Append-only and hash-chained per `chain_key`. No foreign keys on purpose, so history outlives the rows it describes.

| Column | Type | Notes |
| --- | --- | --- |
| id | bigint identity PK |  |
| chain\_key | text | Organisation id, or `platform` |
| chain\_seq | bigint | Set by trigger; UNIQUE (chain\_key, chain\_seq) |
| organisation\_id, actor\_user\_id | uuid, null |  |
| action, entity\_type | text |  |
| entity\_id, request\_id | text, null |  |
| metadata | jsonb, null | Identifiers and state changes only; never PII or health data |
| prev\_hash, row\_hash | text | Set by trigger (SHA-256 hex) |

**idempotency\_keys** 

| Column | Type | Notes |
| --- | --- | --- |
| id | uuid PK |  |
| user\_id | uuid FK users | CASCADE |
| key | varchar(255) | Client-supplied Idempotency-Key |
| method, path | varchar |  |
| request\_hash | text | SHA-256 of the body; rejects key reuse with a different payload |
| state | idempotency\_state |  |
| response\_status, response\_body | int, jsonb | Replayed on a repeat call |
| expires\_at | timestamptz | 24 hour TTL (cleanup job, Step 6) |
|  |  | UNIQUE (user\_id, key) |

#### Phase 2 placeholders

**service\_providers** (id, name, type, user\_id unique null, organisation\_id null, deleted\_at) and **maintenance\_records** (id, device\_id, organisation\_id, performed\_by\_id, description, cost numeric(12,2) null, currency char(3) null). Phase 2 replaces maintenance records with repair tickets. Both have RLS enabled and no Phase 1 module.

### 2.4 Integrity rules

| Rule | Mechanism |
| --- | --- |
| Email is lowercase and trimmed | CHECK on users |
| Country code format | CHECK on organisations |
| Request and loan periods are valid | CHECK due > start |
| `returned_at` set iff loan RETURNED | CHECK on loans |
| Cost requires a currency | CHECK on maintenance\_records |
| No overlapping loans per device | EXCLUDE USING gist (device\_id WITH =, tstzrange(starts\_at, due\_at, '\[)') WITH &&) WHERE status IN (SCHEDULED, ACTIVE); needs `btree_gist`; violation is SQLSTATE 23P01 |
| One pending request per user and device | Partial unique index WHERE status = PENDING |
| One active consent per user, purpose and version | Partial unique index WHERE withdrawn\_at IS NULL |
| Asset tags are unique per organisation | UNIQUE (organisation\_id, asset\_tag) |
| Child rows cannot carry a different tenant than their device | Composite FK (device\_id, organisation\_id) on requests, loans, inspections, maintenance records |
| Inspections and audit rows are immutable | BEFORE UPDATE/DELETE (and TRUNCATE for audit) triggers raise an error, plus REVOKE |

### 2.5 Indexes

PostgreSQL does not index foreign keys automatically, so each is indexed explicitly \[1\].

| Table | Indexes |
| --- | --- |
| users | (deleted\_at) |
| refresh\_tokens | (user\_id), (family\_id), (expires\_at) |
| consent\_records | (user\_id, purpose) |
| organisations | (verification\_status) |
| organisation\_members | (organisation\_id) |
| assistive\_devices | (organisation\_id, status), (category\_id, status) |
| device\_requests | (user\_id, status), (organisation\_id, status), (device\_id) |
| loans | (organisation\_id, status), (borrower\_id, status), (device\_id), (due\_at) |
| device\_inspections | (device\_id, created\_at), (organisation\_id), (loan\_id) |
| audit\_logs | (organisation\_id, created\_at), (actor\_user\_id, created\_at), (entity\_type, entity\_id) |
| idempotency\_keys | (expires\_at) |

### 2.6 Delete behaviour

| Behaviour | Applies to |
| --- | --- |
| RESTRICT (history must not vanish) | requests, loans, inspections, devices, categories, memberships to organisations, consent records |
| CASCADE (user-owned secrets) | credentials, refresh tokens, idempotency keys, memberships to users |
| SET NULL (optional links) | decided\_by, inspection loan link, maintenance performer, service provider links |

## 3. Entity-relationship diagram

```mermaid
erDiagram
  USERS ||--o| USER_CREDENTIALS : has
  USERS ||--o{ REFRESH_TOKENS : owns
  USERS ||--o{ CONSENT_RECORDS : grants
  USERS ||--o{ IDEMPOTENCY_KEYS : sends
  USERS ||--o{ ORGANISATION_MEMBERS : joins
  ORGANISATIONS ||--o{ ORGANISATION_MEMBERS : has
  ORGANISATIONS ||--o{ ORGANISATION_INVITATIONS : receives
  USERS ||--o{ ORGANISATION_INVITATIONS : creates
  ORGANISATIONS ||--o{ ASSISTIVE_DEVICES : owns
  DEVICE_CATEGORIES ||--o{ ASSISTIVE_DEVICES : classifies
  USERS ||--o{ DEVICE_REQUESTS : submits
  USERS |o--o{ DEVICE_REQUESTS : decides
  ASSISTIVE_DEVICES ||--o{ DEVICE_REQUESTS : targets
  DEVICE_REQUESTS ||--o| LOANS : becomes
  USERS ||--o{ LOANS : borrows
  ASSISTIVE_DEVICES ||--o{ LOANS : lent_in
  ASSISTIVE_DEVICES ||--o{ DEVICE_INSPECTIONS : inspected_in
  LOANS |o--o{ DEVICE_INSPECTIONS : triggers
  USERS ||--o{ DEVICE_INSPECTIONS : performs
  ASSISTIVE_DEVICES ||--o{ MAINTENANCE_RECORDS : repaired_in
  ORGANISATIONS |o--o{ SERVICE_PROVIDERS : lists
  USERS |o--o| SERVICE_PROVIDERS : profile

  USERS {
    uuid id PK
    string email UK
    string full_name
    platform_role platform_role
    user_status status
    timestamptz deleted_at
  }
  ORGANISATIONS {
    uuid id PK
    string name
    organisation_type type
    char country_code
    verification_status verification_status
  }
  ORGANISATION_MEMBERS {
    uuid id PK
    uuid user_id FK
    uuid organisation_id FK
    org_role role
  }
  ORGANISATION_INVITATIONS {
    uuid id PK
    uuid organisation_id FK
    uuid created_by_id FK
    char token_hash UK
    char email_hash
    org_role role
    timestamptz expires_at
    timestamptz accepted_at
    timestamptz revoked_at
  }
  ASSISTIVE_DEVICES {
    uuid id PK
    string asset_tag
    device_status status
    condition_grade condition_grade
    uuid category_id FK
    uuid organisation_id FK
  }
  DEVICE_REQUESTS {
    uuid id PK
    uuid user_id FK
    uuid device_id FK
    uuid organisation_id FK
    request_status status
    timestamptz requested_starts_at
    timestamptz requested_due_at
    string justification_ciphertext
  }
  LOANS {
    uuid id PK
    uuid request_id FK
    uuid device_id FK
    uuid borrower_id FK
    loan_status status
    timestamptz starts_at
    timestamptz due_at
    timestamptz returned_at
  }
  DEVICE_INSPECTIONS {
    uuid id PK
    uuid device_id FK
    uuid loan_id FK
    uuid inspector_id FK
    condition_grade condition_grade
    boolean sanitised
    jsonb checklist
  }
  AUDIT_LOGS {
    bigint id PK
    string chain_key
    bigint chain_seq
    string action
    string entity_type
    string row_hash
  }
```

Notes on the diagram:

- `AUDIT_LOGS` has no relationships by design (no foreign keys), so it is shown standalone.
- `device_requests`, `loans`, `device_inspections` and `maintenance_records` each reference a device through a **composite key** (`device_id`, `organisation_id`), so the row's tenant always equals the device's tenant.
- `organisation_invitations` stores one-time invitation token and email digests, the invited role, expiry and acceptance/revocation timestamps. It references the organisation and creator; the token itself is returned once and is never stored in plaintext.

## 4. Data-layer security

### 4.1 Database roles and grants

| Role | Purpose | Key rules |
| --- | --- | --- |
| prisma (owner) | Runs `migrate deploy` and the seed script | Used only by the pipeline and developers; never read by application code |
| accessloop\_app | Runtime connections through the Supabase transaction pooler | Not superuser, NOBYPASSRLS, not table owner; no DELETE on soft-delete tables; no INSERT or UPDATE on device\_categories; no UPDATE, DELETE or TRUNCATE on audit\_logs and device\_inspections; no access to `_prisma_migrations` |

Superusers and BYPASSRLS roles skip RLS, and table owners skip it unless FORCE is set \[2\]. The backend therefore checks its own role at startup and refuses to run if the role could bypass RLS.

### 4.2 RLS context

The backend sets three transaction-local settings with `set_config(name, value, true)` at the start of every database transaction:

| Setting | Meaning |
| --- | --- |
| app.user\_id | Authenticated user |
| app.org\_id | Active organisation (from the access token, validated against membership) |
| app.is\_platform\_admin | `true` only for a database-verified platform admin or a system job |

The helper functions `app_user_id()`, `app_org_id()` and `app_is_admin()` return NULL or false when a setting is missing, so an unset context matches no rows (fail closed). `auth_lookup_user_id(email)` is a SECURITY DEFINER function that returns only the user id and is the single lookup allowed before a context exists.

### 4.3 Policy summary

| Table | Read | Write |
| --- | --- | --- |
| users | Self, admin, co-members of the active org, requesters to the active org | Insert only as self with role USER; update self (role stays USER) or admin |
| user\_credentials, refresh\_tokens, idempotency\_keys | Own rows only | Own rows only |
| consent\_records | Self or admin | Insert and update own rows |
| organisations | Admin, own active org, or VERIFIED and not deleted | Insert as PENDING with id equal to app.org\_id; update own org or admin |
| organisation\_members | Active org, own rows, admin | Active org or admin |
| assistive\_devices | Active org, admin, or AVAILABLE and not deleted (any authenticated user) | Active org or admin |
| device\_requests | Requester, active org, admin | Insert as requester; update requester, org or admin |
| loans | Borrower, active org, admin | Active org or admin |
| device\_inspections | Active org or admin | Insert for active org or admin |
| audit\_logs | Active org or admin | Insert with null org, active org, or admin |

### 4.4 Audit chain

A BEFORE INSERT trigger serialises writers per chain with an advisory lock, assigns `chain_seq`, copies the previous `row_hash` into `prev_hash`, stamps `created_at`, and computes `row_hash` as SHA-256 over the previous hash, chain key, sequence, organisation, actor, action, entity, request id, metadata and timestamp. The application cannot supply or override these values. The chain is tamper-evident, not tamper-proof: anyone with owner-level access can rewrite it. Step 6 adds batch verification and a periodic signed export of chain heads to write-once storage.

### 4.5 Sensitive data

Disability and health information is special-category data. Phase 1 treats `justification_ciphertext` as possible health data: AES-256-GCM envelope encryption with a per-record data key wrapped by a key-encryption key, and additional authenticated data binding table, column and record id. It is never logged, never placed in queue payloads, and never returned in list endpoints.

### 4.6 Known gaps and caveats

| Gap | Mitigation |
| --- | --- |
| 
| RLS cannot restrict columns, and `requests_update` lets a requester change any column of their own request | The service layer permits requesters only the cancel transition; negative test required |
| The overlap constraint covers scheduled ranges only | Approval also requires `device.status = AVAILABLE` under a row lock |
| INSERT ... RETURNING must pass the SELECT policy | Set the context before bootstrap inserts (registration, organisation creation) |
| bigint (`audit_logs.id`, `chain_seq`) breaks `JSON.stringify` | Serialise as strings |
| Supabase exposes `public` through its Data API and may grant `anon` and `authenticated` access to new tables (UNVERIFIED for custom owner roles) | Check grants after deploy; revoke or disable the Data API |

## 5. Backend architecture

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

### 5.1 System overview

The backend is a modular monolith: one NestJS API and one BullMQ worker built from the same codebase, backed by PostgreSQL on Supabase and Redis. Services are split out only if scale demands it. The diagram below shows how the parts connect and which database role each one uses.


Browsers call the API over HTTPS. The API and the worker use the pooled app role; migrations and seeds use the owner role and run only from the pipeline.

### 5.2 Technology decisions

| Concern | Decision | Reason |
| --- | --- | --- |
| Language, runtime | TypeScript (strict), Node.js LTS | Type safety; matches the existing React, NestJS, Prisma stack |
| Framework | NestJS | Modules, guards, pipes and interceptors map directly to the security pipeline |
| ORM | Prisma, plus raw SQL migrations | Prisma cannot express exclusion constraints, RLS policies or triggers |
| Database access | One pooled Prisma client; runtime through the Supabase transaction pooler (port 6543, `pgbouncer=true`); migrations through a direct or session connection (port 5432) | Supabase's Prisma guide recommends this split \[3\] |
| Queue | Redis and BullMQ; separate worker entrypoint | API and worker scale independently |
| Authentication | argon2id passwords; short-lived JWT access token; rotating refresh token in an httpOnly cookie | OWASP and RFC 8725 guidance \[4\]\[5\] |
| Validation | DTO classes with whitelist and forbid-unknown-properties | Blocks mass assignment |
| Logging | Structured JSON with PII redaction and a request id | Traceability without leaking data |
| API description | OpenAPI generated from decorators (3.1 output is UNVERIFIED for the installed version) | Single source of truth for the SPA client |
| Tests | Jest, Supertest, real PostgreSQL | RLS and constraints must be tested against the real engine |

### 5.3 Modules

| Module | Responsibility | Status |
| --- | --- | --- |
| config | Typed, validated environment; fails fast at startup | Step 2 |
| prisma | Single `PrismaService`; startup check that the DB role cannot bypass RLS | Step 2 |
| common | Error filter and model, validation pipe, serializers, logging, keyset pagination | Step 2 |
| crypto | AES-256-GCM envelope encryption, key provider, hashing helpers | Step 2 |
| audit | Writes audit rows in the caller's transaction; read and verify API | Step 2 and 6 |
| auth | Register, login, refresh, logout, switch organisation, guards, permission matrix | Step 3 |
| users | Own profile, account deletion, data export, admin suspension | Step 4 |
| organisations | Onboarding, verification, membership, invitations | Step 4 |
| categories | Read-only list of active categories | Step 4 |
| devices | Inventory CRUD, discovery search | Step 4 |
| requests | Create, cancel, approve, reject, expire | Step 5 |
| loans | Handover, return, cancel, overdue view | Step 5 |
| inspections | Condition grading, sanitisation, restock, repair or retire outcome | Step 5 |
| consents | Grant, withdraw, consent gating | Step 6 |
| notifications | BullMQ producers, worker, channel interface (email stub only) | Step 6 |
| health | Liveness, readiness, metrics | Step 7 |

Payments, repairs and messaging channels will be added as new modules behind the same interfaces.

### 5.4 Layering rules

- **Controller** handles HTTP only: routing, DTO binding, status codes. No business rules and no Prisma calls.
- **Service** holds business rules and the state machines, and decides the transaction boundary.
- **Repository** is the only place that touches Prisma, and receives the transaction client from the service.
- **DTOs** are separate from entities; responses use allow-list serializers so entities never leak.
- Only `PrismaService` may create a Prisma client, and every query runs inside `DbContextService` so the RLS context is always set. Lint rules enforce both.

### 5.5 Request pipeline

Every request passes these stages in order; a failure at any stage ends the request with the standard error model.

1. Request id assigned (an inbound id is accepted only if it matches a strict pattern).
2. Helmet headers, CORS allow-list, body size and request timeout limits.
3. Rate limiting (Redis-backed, per route, keyed by trusted-proxy IP and, for login, a hash of the email).
4. `JwtAuthGuard`: deny by default; only routes marked public skip it.
5. Permission guard: role and permission check from the central matrix (section 7).
6. Validation pipe: whitelist, forbid unknown properties, no implicit conversion.
7. Idempotency interceptor on state-changing routes.
8. Controller, then service, then `DbContextService.run(...)`, which opens a transaction and sets the RLS context.
9. Repository queries and the audit insert, all in the same transaction.
10. Allow-list serializer on the way out; the exception filter maps any error to the stable error model.

### 5.6 Tenant context and transactions

`DbContextService` is the only door to the database. It opens an interactive transaction, calls `set_config` for `app.user_id`, `app.org_id` and `app.is_platform_admin` with transaction-local scope, and runs the caller's function with the transaction client.

| Entry point | Use |
| --- | --- |
| `runAsUser(ctx, fn)` | Normal authenticated requests |
| `runAsNewUser(id, fn)` | Registration: sets `app.user_id` to the new id so the insert passes RLS |
| `runAsNewOrg(userId, orgId, fn)` | Organisation onboarding: sets `app.org_id` to the new organisation id |
| `runAsSystem(reason, fn)` | Background jobs only; sets the admin flag, requires a reason, always audited |

Rules: never use session-level `SET` (pooled connections would leak context between requests); the context must not survive commit or rollback; serialization and deadlock failures (40001, 40P01, Prisma P2034) are retried a bounded number of times with jittered backoff; transactions are never nested. Whether `set_config(..., true)` behaves as expected behind the Supabase transaction pooler is UNVERIFIED and is covered by a leak test in Step 2.

### 5.7 Workflow state machines

Each aggregate has one pure transition function: (state, event, actor) returns the new state or a typed error. Services only orchestrate it. The tables below are the proposed transitions and are finalised in Step 5.

**DeviceRequest**

| From | Event | To | Actor |
| --- | --- | --- | --- |
| PENDING | approve | APPROVED (creates a Loan) | Org staff or admin of the owning organisation |
| PENDING | reject | REJECTED | Org staff or admin |
| PENDING | cancel | CANCELLED | Requester (the only transition a requester may trigger) |
| PENDING | expire | EXPIRED | System job |

**Loan**

| From | Event | To | Actor |
| --- | --- | --- | --- |
| (new) | request approved | SCHEDULED | System, in the approval transaction |
| SCHEDULED | handover | ACTIVE | Org staff or admin |
| SCHEDULED | cancel | CANCELLED | Org staff or admin |
| ACTIVE | return | RETURNED | Org staff or admin |

**Device**

| From | Event | To |
| --- | --- | --- |
| AVAILABLE | request approved | RESERVED |
| RESERVED | loan cancelled | AVAILABLE |
| RESERVED | handover | ON\_LOAN |
| ON\_LOAN | return | PENDING\_INSPECTION |
| PENDING\_INSPECTION | inspection outcome RESTOCK, REPAIR or RETIRE | AVAILABLE, IN\_REPAIR or RETIRED |
| AVAILABLE or IN\_REPAIR | inspection outcome | AVAILABLE, IN\_REPAIR or RETIRED |
| RETIRED | none | terminal |

Inspection rules: RESTOCK requires `sanitised = true` and a grade of EXCELLENT, GOOD or FAIR; an UNSAFE grade forces REPAIR or RETIRE; a POOR grade needs an explicit REPAIR or RETIRE. The inspection row, the device status and the device grade change in one transaction.

&#91;embedded content: request, loan and device status · 3 lanes\]

Dashed lines tie each loan step to the device status that changes in the same transaction. The inspection outcome decides whether the device returns to Available, goes to In repair, or is Retired.

### 5.8 Concurrency control

| Risk | Defence |
| --- | --- |
| Two staff approve different requests for one device | Transactions lock the device row first (`SELECT ... FOR UPDATE`), then the request, then the loan, always in that order; approval requires `device.status = AVAILABLE` |
| Overlapping date ranges slip past the application check | Database exclusion constraint on loans; SQLSTATE 23P01 maps to HTTP 409 |
| Double-click or client retry repeats a transition | Required `Idempotency-Key` header; stored response replayed on a repeat with the same payload |
| Same key, different payload | HTTP 422 |
| Deadlock or serialization failure | Fixed lock order plus bounded retry |

### 5.9 Authentication design

- **Access token:** JWT, at most 15 minutes, pinned algorithm, issuer and audience; claims limited to subject, active organisation and session family. Platform role is never trusted from the token; it is read from the database for each request \[5\].
- **Refresh token:** opaque 256-bit secret in the format `<userIdBase64url>.<secret>`, so the user context can be set before the database lookup. Only a SHA-256 hash is stored. Tokens rotate on every use; presenting a rotated or revoked token revokes the whole family.
- **Cookie:** httpOnly, Secure, SameSite=Strict, path `/auth`. State-changing cookie endpoints also require a custom header and an Origin check.
- **Login:** a user lookup through `auth_lookup_user_id`, a dummy hash for unknown emails to equalise timing, progressive lockout whose counter is committed before the 401 is returned, and one generic error for all failure causes.
- **Passwords:** argon2id with OWASP-minimum parameters (19 MiB memory, 2 iterations, 1 degree of parallelism) as the floor \[6\]; a concurrency limiter bounds hashing load.
- **MFA:** interface and response field reserved for ORG\_ADMIN and ADMIN; TOTP is not implemented in Phase 1.

### 5.10 Notifications and background jobs

Domain events are dispatched after commit through an event port and enqueued on a Redis queue with minimal payloads (ids and locale only, no PII or health data). A separate worker process resolves recipient details at send time and calls a channel interface; Phase 1 ships an email stub that logs masked output.

| Job | Purpose |
| --- | --- |
| Expire pending requests | Moves stale PENDING requests to EXPIRED |
| Due-soon and overdue reminders | Notification events |
| Purge expired tokens and idempotency keys | Keeps tables bounded |
| Audit chain verification and chain-head export | Tamper detection |
| Encryption key re-wrap | Key rotation in bounded batches |
| Retention job | Nulls stored justification ciphertext a configured number of days after return |

All jobs run in the system context with an audited reason, are idempotent, use bounded batches, and are protected against duplicate runs across instances. Queues have concurrency limits, retry with backoff, bounded retention of finished jobs, and a depth check that applies back-pressure to producers.

### 5.11 Cross-cutting concerns

| Concern | Approach |
| --- | --- |
| Configuration | Validated at startup; no secrets in code or logs; the runtime never reads the owner connection string |
| Error handling | Typed domain exceptions mapped to one error model; no stack traces or SQL to clients; RLS denials return 404 to avoid revealing existence |
| Logging | Structured logs; redaction of authorization, cookies, passwords, tokens, justification and email; request bodies never logged |
| Resource safety | Single pooled client; statement and idle timeouts; bounded caches; streamed file I/O; graceful shutdown that drains HTTP, queues and the database; fatal handlers for unhandled rejections |
| Observability | Liveness and readiness probes; metrics for heap, event-loop delay, request duration by route template and queue depth |
| Supply chain | Locked dependencies, dependency and secret scanning, SAST and image scanning in CI |

## 6. REST API

Phase 1 exposes about 55 endpoints. The tables list each route, who may call it and what it does. The OpenAPI specification will be generated from the code in Step 7, so these tables are the design contract and the spec becomes the source of truth after that.

### 6.1 Conventions

| Topic | Convention |
| --- | --- |
| Base path | `/api/v1` (proposed; paths below are shown without it) |
| Format | JSON in and out; UTF-8; ISO 8601 timestamps in UTC; UUID identifiers; 64-bit integers serialised as strings |
| Authentication | `Authorization: Bearer <access token>`; the refresh token travels only in an httpOnly cookie scoped to `/auth` |
| Active organisation | Carried in the access token; changed with `POST /auth/switch-org` |
| Idempotency | `Idempotency-Key` header (16 to 128 characters) is required on `POST /requests` and every state transition |
| Pagination | Keyset: `?limit=` (default 20, maximum 50) and `?cursor=`; responses return `items` and `nextCursor` |
| Unknown fields | Rejected with 400 (whitelist validation) |
| Access labels | **Public** no token; **Auth** any signed-in user; **Staff** ORG\_STAFF or ORG\_ADMIN of the active organisation; **OrgAdmin** ORG\_ADMIN of the active organisation; **Admin** platform ADMIN |

### 6.2 Error model

Every error uses one shape. Stack traces, SQL and internal field names never appear.

```json
{
  "error": {
    "code": "DEVICE_NOT_AVAILABLE",
    "message": "The device is not available for the requested period.",
    "requestId": "b3f1c2d4-0000-0000-0000-000000000000",
    "details": []
  }
}
```

| Status | Used for |
| --- | --- |
| 400 | Validation failure, unknown field, malformed cursor |
| 401 | Missing, expired or invalid token; failed login (one generic message) |
| 403 | Authenticated but not permitted; missing consent |
| 404 | Not found, or hidden by tenant isolation (existence is not revealed) |
| 409 | Duplicate, state conflict, loan overlap, idempotent request still in progress, retryable serialization failure |
| 413 | Payload too large |
| 422 | Idempotency key reused with a different payload; semantic rule violations |
| 429 | Rate limit exceeded |
| 500 | Unexpected error (generic message, logged with the request id) |
| 503 | Readiness probe failing |

### 6.3 Authentication and account

| Method | Path | Access | Purpose and notes |
| --- | --- | --- | --- |
| POST | /auth/register | Public | Create account, record required consents, return tokens. Strictly throttled; 409 if the email exists (accepted enumeration risk, see section 8) |
| POST | /auth/login | Public | Returns an access token and sets the refresh cookie; one generic 401; response shape reserves `mfaRequired` |
| POST | /auth/refresh | Cookie | Rotates the refresh token; custom header and Origin check; reuse of a rotated token revokes the family |
| POST | /auth/logout | Auth | Revokes the current session family |
| POST | /auth/logout-all | Auth | Revokes every session of the user |
| POST | /auth/switch-org | Auth | Body `organisationId`; verifies membership; returns a new access token |
| POST | /auth/password/change | Auth | Needs the current password; revokes all sessions |
| POST | /auth/password/forgot | Public | Stub: always 202, generates no token |
| POST | /auth/password/reset | Public | Disabled behind a feature flag in Phase 1 |
| GET | /auth/me | Auth | Current user, platform role, active organisation and role |
| GET | /users/me | Auth | Own profile |
| PATCH | /users/me | Auth | `fullName` only |
| DELETE | /users/me | Auth | Soft delete and anonymise; revokes tokens; blocked while a loan is open |
| GET | /users/me/export | Auth | Basic data-subject export |
| PATCH | /admin/users/:id/status | Admin | Suspend or reactivate; revokes tokens |
| POST | /consents | Auth | Grant a purpose for a policy version |
| POST | /consents/:purpose/withdraw | Auth | Withdraw consent |
| GET | /consents/me | Auth | Own consent history |

### 6.4 Organisations and membership

| Method | Path | Access | Purpose and notes |
| --- | --- | --- | --- |
| POST | /organisations | Auth | Onboarding: status PENDING; creator becomes ORG\_ADMIN |
| GET | /organisations | Auth | VERIFIED organisations; admins may filter by status |
| GET | /organisations/:id | Auth | Full record for members and admins; minimal public view otherwise |
| PATCH | /organisations/:id | OrgAdmin | Allow-listed fields only |
| POST | /admin/organisations/:id/verification | Admin | Body: VERIFIED, REJECTED or SUSPENDED, plus a non-clinical reason; audited |
| GET | /organisations/:id/members | Staff | List members |
| PATCH | /organisations/:id/members/:memberId | OrgAdmin | Change role; the last ORG\_ADMIN cannot be demoted |
| DELETE | /organisations/:id/members/:memberId | OrgAdmin | Remove member; the last ORG\_ADMIN cannot be removed |
| POST | /organisations/:id/invitations | OrgAdmin | Create a seven-day invitation; the token is shown once. A new invitation for the same organisation and email revokes the previous pending invitation |
| POST | /organisations/invitations/accept | Auth | Accept a non-expired, non-revoked invitation addressed to the caller's email; adds the caller to the organisation with the invited role |

### 6.5 Catalogue and inventory

| Method | Path | Access | Purpose and notes |
| --- | --- | --- | --- |
| GET | /categories | Auth | Active categories (mobility aids in Phase 1) |
| GET | /devices | Auth | Discovery. Only AVAILABLE devices of verified organisations. Filters: `categoryId`, `organisationId`, `countryCode`, `q`, `minCondition` |
| GET | /devices/:id | Auth | Public view; full view for the owning organisation |
| GET | /org/devices | Staff | Full inventory of the active organisation, all statuses, with asset tags |
| POST | /devices | Staff | Create a device; the organisation must be VERIFIED and the category active; asset tag generated if omitted |
| PATCH | /devices/:id | Staff | `name` and `description` only; status and grade change only through workflows |
| DELETE | /devices/:id | OrgAdmin | Soft delete; only when AVAILABLE or RETIRED with no open request or loan (proposed) |
| POST | /devices/:id/inspections | Staff | Record grade, sanitisation, checklist and outcome (RESTOCK, REPAIR or RETIRE); needs `Idempotency-Key` |

### 6.6 Requests and loans

| Method | Path | Access | Purpose and notes |
| --- | --- | --- | --- |
| POST | /requests | Auth | Create a request; needs `Idempotency-Key`; an optional justification is encrypted and requires health-data consent |
| GET | /requests | Auth | Own requests |
| GET | /org/requests | Staff | Organisation requests, filter by status; never includes the justification |
| GET | /requests/:id | Auth | Requester or organisation staff; justification decrypted only here, and the read is audited |
| POST | /requests/:id/cancel | Auth | Requester, PENDING only |
| POST | /requests/:id/approve | Staff | Locks the device, creates a SCHEDULED loan; needs `Idempotency-Key` |
| POST | /requests/:id/reject | Staff | Non-clinical reason; needs `Idempotency-Key` |
| GET | /loans | Auth | Own loans |
| GET | /org/loans | Staff | Filter `overdue=true` (derived: ACTIVE and past due) |
| POST | /loans/:id/handover | Staff | SCHEDULED to ACTIVE; device to ON\_LOAN |
| POST | /loans/:id/return | Staff | ACTIVE to RETURNED; device to PENDING\_INSPECTION |
| POST | /loans/:id/cancel | Staff | SCHEDULED to CANCELLED; device back to AVAILABLE |

Example: creating a request.

```json
POST /requests
Idempotency-Key: 6f1d2b9e-7c1a-4e55-9d3a-0a1b2c3d4e5f

{
  "deviceId": "3b9a6c0e-1111-4222-8333-444455556666",
  "requestedStartsAt": "2026-12-10T09:00:00Z",
  "requestedDueAt": "2027-01-10T09:00:00Z",
  "justification": "Optional free text"
}
```

The 201 response returns the request id, `status: PENDING`, the device id, the requested period and `createdAt`. The justification is never echoed back.

### 6.7 Audit and operations

| Method | Path | Access | Purpose and notes |
| --- | --- | --- | --- |
| GET | /org/audit-logs | OrgAdmin | Filters: action, entity type, actor, date range; keyset pagination on chain sequence |
| GET | /admin/audit-logs | Admin | Platform-wide chain |
| GET | /health/live | Public | Process is up; no dependencies checked |
| GET | /health/ready | Public | Database and Redis reachable; no sensitive detail |
| GET | /metrics | Internal | Prometheus metrics on a protected port or with a bearer token; no PII in labels |

## 7. Permission matrix

Organisation roles apply only inside the caller's active organisation. Every signed-in user is also a USER. Admin access to organisation data goes through a database-verified admin context, never through a token claim alone.

| Capability | Anonymous | USER | ORG\_STAFF | ORG\_ADMIN | Platform ADMIN |
| --- | --- | --- | --- | --- | --- |
| Register, log in | Yes | n/a | n/a | n/a | n/a |
| Manage own profile, sessions and consents | No | Yes | Yes | Yes | Yes |
| Create an organisation | No | Yes | Yes | Yes | Yes |
| Update organisation, manage members and invitations | No | No | No | Yes | Yes |
| Verify or suspend an organisation | No | No | No | No | Yes |
| Browse and view devices | No | Yes | Yes | Yes | Yes |
| Create and update devices | No | No | Yes | Yes | Yes |
| Soft-delete a device (proposed) | No | No | No | Yes | Yes |
| Create and cancel own requests | No | Yes | Yes | Yes | Yes |
| Read own requests and loans | No | Yes | Yes | Yes | Yes |
| Read organisation requests and loans | No | No | Yes | Yes | Yes |
| Approve or reject requests | No | No | Yes | Yes | Yes |
| Hand over, return or cancel loans | No | No | Yes | Yes | Yes |
| Record inspections | No | No | Yes | Yes | Yes |
| Read the organisation audit log | No | No | No | Yes | Yes |
| Read the platform audit log, suspend users | No | No | No | No | Yes |
| Health probes | Yes | Yes | Yes | Yes | Yes |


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

## References

1. Prisma, *Indexes*: https://www.prisma.io/docs/orm/prisma-schema/data-model/indexes
2. PostgreSQL, *Row security policies*: https://www.postgresql.org/docs/current/ddl-rowsecurity.html
3. Supabase, *Prisma guide*: https://supabase.com/docs/guides/database/prisma
4. OWASP, *Application Security Verification Standard*: https://owasp.org/www-project-application-security-verification-standard/
5. IETF, *RFC 8725: JWT Best Current Practices*: https://www.rfc-editor.org/rfc/rfc8725
6. OWASP, *Password Storage Cheat Sheet*: https://cheatsheetseries.owasp.org/cheatsheets/Password\_Storage\_Cheat\_Sheet.html
7. PostgreSQL, *Exclusion constraints*: https://www.postgresql.org/docs/current/ddl-constraints.html#DDL-CONSTRAINTS-EXCLUSION
8. PostgreSQL, *btree\_gist*: https://www.postgresql.org/docs/current/btree-gist.html
9. NIST, *SP 800-38D (GCM)*: https://csrc.nist.gov/pubs/sp/800/38/d/final
