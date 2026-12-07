# AccessLoop — Software Requirements Specification and System Diagrams

**Version:** 1.0  
**Baseline:** Phase 1 implementation on `feature/dashboard-integration`  
**Reviewed:** 5 December 2026

## 1. Introduction

### 1.1 Purpose
This document specifies the implemented Phase 1 requirements and core interactions of AccessLoop. It combines the Software Requirements Specification (SRS) with use-case, sequence, and workflow diagrams for developers, reviewers, testers, and stakeholders.

### 1.2 Scope
AccessLoop is an assistive-technology access network connecting people seeking devices with organisations that manage assistive-device inventories (including hospitals, rehabilitation centres, NGOs, and suppliers).

Phase 1 includes account registration and authentication; role-based access; beneficiary device discovery and requests; organisation inventory, request decisions, loans, returns and inspections; organisation membership administration; platform user and organisation administration; audit-log review and verification; tenant isolation, consent, and idempotent request handling.

**Out of scope:** payments, a public repair marketplace, repair-ticket management, and SMS/WhatsApp delivery. These must not be represented as currently implemented features.

### 1.3 Definitions

| Term | Meaning |
|---|---|
| Beneficiary | Registered `USER` seeking an assistive device |
| `ORG_STAFF` | Organisation member authorised for operational tasks |
| `ORG_ADMIN` | Organisation member with operational and membership-administration permissions |
| `ADMIN` | Platform-level administrator |
| Device request | Beneficiary request to use a device for a specified period |
| Loan | Custody record created from an approved request |
| RLS | PostgreSQL Row-Level Security |
| Idempotency key | Client key used to prevent duplicate processing of a retried operation |
| Audit chain | Append-only, hash-linked audit records |

## 2. Overall system description

### 2.1 Architecture

```mermaid
flowchart LR
  B[Beneficiary browser] --> FE[React and Vite client]
  O[Organisation browser] --> FE
  A[Platform admin browser] --> FE
  FE <-->|HTTP and JSON| API[NestJS REST API]
  API --> AUTH[Authentication and permission guards]
  API <--> DB[(PostgreSQL and Prisma)]
  DB --> RLS[Row-Level Security]
  API <--> REDIS[(Redis)]
  API --> AUDIT[Append-only audit log]
```

### 2.2 Roles and responsibilities

| Role | Responsibilities |
|---|---|
| `USER` | Browse discoverable devices, view details, submit and track own requests, cancel eligible requests, manage own profile |
| `ORG_STAFF` | Manage organisation inventory and operational requests, loans, and inspections |
| `ORG_ADMIN` | Organisation operational functions plus member and invitation administration |
| `ADMIN` | Review audit logs, verify audit chains, manage user status, and manage organisation verification |

A user may belong to multiple organisations. Platform roles and organisation membership roles are separate; organisation operations are scoped to the active organisation.

### 2.3 Technology and environment

- Client: React, Vite, TypeScript, React Router, Axios.
- API: NestJS and TypeScript.
- Persistence: PostgreSQL 16 through Prisma ORM.
- Supporting service: Redis 7.
- Authentication: JWT access token and HTTP-only refresh-token cookie.
- Tests: Jest, Vitest, React Testing Library, Playwright.
- Documented local ports: client 5173, API 3000, PostgreSQL host 5433, Redis 6379.

### 2.4 Assumptions

Users have a modern browser and network access; API, database, and Redis are available; organisation users have active memberships; categories are active before devices are created; migrations are applied; production secrets and origins are configured outside source control.

## 3. Functional requirements

### 3.1 Identity and access

- **FR-001:** The system shall support registration with required details and policy consents.
- **FR-002:** The system shall authenticate users and issue an access token and refresh session.
- **FR-003:** The refresh token shall be set in an HTTP-only cookie and excluded from the JSON response.
- **FR-004:** Authenticated users shall be able to refresh a session, retrieve their profile, and log out.
- **FR-005:** Protected client routes and API operations shall enforce platform roles, organisation membership, and permissions.
- **FR-006:** Public registration shall not grant the platform `ADMIN` role.
- **FR-007:** Users with multiple memberships shall be able to switch active organisations.

### 3.2 Beneficiary features

- **FR-008:** Authenticated beneficiaries shall browse discoverable devices and active categories.
- **FR-009:** Beneficiaries shall view details of discoverable devices.
- **FR-010:** Beneficiaries shall submit device requests with requested start and due dates.
- **FR-011:** Required health-data-processing consent shall be recorded before processing request justification that may contain health information.
- **FR-012:** Request creation shall support idempotency to prevent duplicate submissions.
- **FR-013:** Beneficiaries shall view their own requests and cancel only requests in cancellable states.
- **FR-014:** Beneficiaries shall retrieve and update permitted fields of their own profile.

### 3.3 Organisation operations

- **FR-015:** Authorised organisation users shall view their organisation's inventory.
- **FR-016:** Authorised users shall create, update, and retire devices subject to validation and permissions.
- **FR-017:** Authorised users shall list requests belonging to their active organisation.
- **FR-018:** Authorised users shall approve or reject eligible pending requests and record the decision.
- **FR-019:** Authorised users shall manage eligible loans, including handover, return, and cancellation.
- **FR-020:** Authorised users shall record device inspections, including condition, sanitisation, checklist, and permitted notes.
- **FR-021:** Only `ORG_ADMIN` shall administer organisation members and invitations.
- **FR-022:** Organisation users shall not read or mutate another organisation's tenant-owned records.

### 3.4 Platform administration and audit

- **FR-023:** Platform administrators shall review audit logs.
- **FR-024:** Platform administrators shall be able to verify audit-chain integrity.
- **FR-025:** Platform administrators shall manage user status.
- **FR-026:** Platform administrators shall manage organisation verification status.
- **FR-027:** Security-relevant and business-critical state changes shall be recorded in the append-only audit log.

### 3.5 Data integrity

- **FR-028:** Request and loan date ranges shall be valid (`due` later than `start`).
- **FR-029:** Scheduled or active loans for the same device shall not overlap.
- **FR-030:** A user shall not have more than one pending request for the same device.
- **FR-031:** Consent, inspection, and audit history shall be preserved; immutable records shall not be modified through ordinary operations.
- **FR-032:** Overdue status shall be derived from an `ACTIVE` loan whose due date has passed, rather than stored as an independent status.

## 4. External interfaces

### 4.1 User interface

The client provides public landing, registration, and login pages; beneficiary dashboard, device directory/details, request list, and profile; organisation dashboard, inventory, device details, request management, loans, and member management for `ORG_ADMIN`; and platform dashboard, audit logs, users, and organisation management. Data-driven pages should expose loading, empty, and error states.

### 4.2 API and data interfaces

The client communicates with the NestJS API over HTTP using JSON. The API exposes authentication, device, category, request, organisation, loan, inspection, user, and administration operations. Exact route names, DTOs, permission strings, and response schemas in API source code are authoritative. PostgreSQL is the system of record; Prisma provides typed data access; tenant-owned records are protected by RLS and application authorisation. Redis is a supporting service, not the business system of record.

## 5. Non-functional requirements

- **NFR-001 Security:** Protected operations require authentication and the appropriate permission.
- **NFR-002 Tenant isolation:** Organisation-owned records are isolated by tenant context, including database RLS.
- **NFR-003 Credential safety:** Passwords are Argon2-hashed; raw refresh tokens are not stored in the database.
- **NFR-004 Session safety:** Refresh tokens use HTTP-only cookies with appropriate environment-specific security settings.
- **NFR-005 Privacy:** Health-related justification is sensitive, protected/encrypted where configured, and excluded from audit metadata.
- **NFR-006 Auditability:** Audit records are append-only and hash-chained; platform administrators can verify integrity.
- **NFR-007 Integrity:** Constraints and transactions protect relationships, date ranges, uniqueness, and loan availability.
- **NFR-008 Reliability:** Idempotent processing makes safe retries possible for supported operations.
- **NFR-009 Maintainability:** The system uses modular backend code, typed DTOs, automated tests, and setup documentation.
- **NFR-010 Usability:** Data-driven screens communicate loading, empty, success, and failure states.
- **NFR-011 Compatibility:** The client supports modern browsers and responsive layouts.
- **NFR-012 Observability:** Request context and structured audit information support diagnosis and accountability.

## 6. Business rules

1. Public registration creates an ordinary `USER`; platform administration is not self-assigned.
2. Organisation operations require the appropriate active membership, active organisation context, and permission.
3. Beneficiaries discover only devices satisfying the visibility and availability policy.
4. Request and loan due dates must be later than their start dates.
5. A loan is created from an approved request; a request can produce at most one loan.
6. Scheduled and active loans for one device cannot overlap.
7. Device transitions must follow backend lifecycle rules. Return and inspection determine whether a device can be reused or remains unavailable/retired.
8. State changes must be authorised and auditable.
9. Health data must not be written to audit metadata.
10. Inspection and audit records are historical records, not ordinary mutable records.

## 7. Use-case model

### 7.1 Use-case diagram

```mermaid
flowchart LR
  U([Beneficiary / USER])
  S([Organisation Staff])
  OA([Organisation Admin])
  PA([Platform Admin])
  subgraph SYS[AccessLoop]
    UC1((Register and sign in))
    UC2((Manage own profile))
    UC3((Browse catalogue and view device))
    UC4((Submit device request))
    UC5((View or cancel own requests))
    UC6((Manage device inventory))
    UC7((Review and decide requests))
    UC8((Manage loans))
    UC9((Record inspection))
    UC10((Manage organisation members))
    UC11((Switch active organisation))
    UC12((Review audit logs))
    UC13((Verify audit chain))
    UC14((Manage users))
    UC15((Manage organisation verification))
  end
  U --> UC1
  U --> UC2
  U --> UC3
  U --> UC4
  U --> UC5
  S --> UC1
  S --> UC6
  S --> UC7
  S --> UC8
  S --> UC9
  S --> UC11
  OA --> UC1
  OA --> UC6
  OA --> UC7
  OA --> UC8
  OA --> UC9
  OA --> UC10
  OA --> UC11
  PA --> UC1
  PA --> UC12
  PA --> UC13
  PA --> UC14
  PA --> UC15
```

### 7.2 Key use-case specifications

**UC-01 — Register and sign in**  
Actor: visitor or registered user. Preconditions: no active session. Main flow: submit details; validate input and required consents; create account or verify credentials; create session; return access token and user data and set refresh token in HTTP-only cookie; client opens the role-appropriate area. Alternatives: invalid input, missing consent, duplicate email, invalid credentials, suspended account, or throttling; no authenticated session is created. Postcondition: valid session exists only after successful authentication.

**UC-02 — Discover and request a device**  
Actor: beneficiary. Preconditions: authenticated and target device is discoverable/eligible. Main flow: browse catalogue; view details; choose dates; grant required consent; submit with idempotency key; API validates date range, eligibility, duplicate request, and permissions; request is stored as `PENDING`; beneficiary can view it. Alternatives: unavailable device, invalid dates, missing consent, pending duplicate, or idempotency-key payload mismatch. Postcondition: one pending request or a safe validation/conflict response.

**UC-03 — Decide a request**  
Actor: `ORG_STAFF` or `ORG_ADMIN`. Preconditions: actor has decision permission in active organisation; request belongs to that organisation and is `PENDING`. Main flow: list requests; review details; approve or reject; system validates transition, records actor and decision, appends audit entry, and returns updated state. Alternatives: stale state, cross-tenant request, insufficient permission, or business-rule conflict. Postcondition: request is `APPROVED` or `REJECTED` and decision is auditable.

**UC-04 — Handover and return a loan**  
Actor: `ORG_STAFF` or `ORG_ADMIN`. Preconditions: eligible scheduled loan exists in actor's organisation. Main flow: record handover; loan becomes `ACTIVE` with handover timestamp; later record return; loan becomes `RETURNED` with return timestamp; device proceeds to required inspection/availability decision. Alternatives: invalid or duplicate transition, overlapping loan, or cross-tenant access. Postcondition: custody history is preserved.

**UC-05 — Inspect a device**  
Actor: `ORG_STAFF` or `ORG_ADMIN`. Preconditions: inspection permission for device organisation. Main flow: record condition, sanitisation, checklist, and permitted notes; system validates and stores immutable inspection record; inventory state follows inspection rules. Alternatives: invalid checklist, unauthorised actor, or ineligible device. Postcondition: inspection history is preserved.

**UC-06 — Manage organisation membership**  
Actor: `ORG_ADMIN`. Preconditions: active administrator membership. Main flow: list members/invitations; invite a user or update/remove membership where supported; validate role and tenant context; record change. Alternatives: `ORG_STAFF` attempts action, invalid target, or membership constraint conflict. Postcondition: membership reflects the authorised change.

**UC-07 — Platform administration and audit**  
Actor: `ADMIN`. Preconditions: platform administrator role. Main flow: review audit logs, users, or organisations; perform permitted status/verification action; inspect audit-chain verification result. Alternative: non-admin access or invalid transition is rejected. Postcondition: platform action is traceable.

## 8. Sequence diagrams

### 8.1 Registration

```mermaid
sequenceDiagram
  autonumber
  actor User
  participant UI as React Client
  participant API as NestJS Auth API
  participant S as Auth Service
  participant DB as PostgreSQL
  User->>UI: Submit registration and consents
  UI->>API: POST /auth/register
  API->>S: Validate registration
  S->>DB: Check email and policy consent
  DB-->>S: Validation result
  S->>DB: Create USER, credentials, consent and session
  DB-->>S: Created records
  S-->>API: Access token, user and refresh token
  API-->>UI: 201 JSON (accessToken, user, etc.)
  API-->>UI: Set refresh token as HTTP-only cookie
  UI-->>User: Show authenticated application
```

### 8.2 Beneficiary submits a device request

```mermaid
sequenceDiagram
  autonumber
  actor B as Beneficiary
  participant UI as React Client
  participant API as NestJS API
  participant G as Auth and permission guards
  participant S as Request Service
  participant DB as PostgreSQL with RLS
  participant A as Audit Log
  B->>UI: Select device and requested dates
  UI->>API: Submit request + access token + Idempotency-Key
  API->>G: Authenticate and authorise
  G-->>API: Principal and permissions
  API->>S: Validate and create request
  S->>DB: Check visibility, eligibility, dates and pending duplicate
  DB-->>S: Validation data
  S->>DB: Persist request and idempotency result
  DB-->>S: Created PENDING request
  S->>A: Append request-created event
  S-->>API: Request result
  API-->>UI: Success response
  UI-->>B: Display confirmation
```

### 8.3 Organisation decision, handover and return

```mermaid
sequenceDiagram
  autonumber
  actor O as ORG_STAFF / ORG_ADMIN
  participant UI as Organisation Dashboard
  participant API as NestJS API
  participant G as Auth and permission guards
  participant S as Request and Loan Services
  participant DB as PostgreSQL with RLS
  participant A as Audit Log
  O->>UI: Open pending requests
  UI->>API: GET organisation requests
  API->>G: Verify membership and permission
  G-->>API: Active organisation context
  API->>S: List tenant requests
  S->>DB: Query requests within tenant
  DB-->>S: Request records
  S-->>API: Request list
  API-->>UI: Request list
  O->>UI: Approve or reject request
  UI->>API: Decision command
  API->>G: Verify decision permission
  API->>S: Validate pending state and decide
  S->>DB: Update request and create loan if approved
  DB-->>S: Updated records
  S->>A: Append decision event
  S-->>API: Decision result
  API-->>UI: Updated request or loan
  opt Loan is scheduled
    O->>UI: Record handover
    UI->>API: Handover command
    API->>S: Validate scheduled loan
    S->>DB: Set ACTIVE and handover timestamp
    S->>A: Append handover event
    API-->>UI: Updated loan
    O->>UI: Record return
    UI->>API: Return command
    API->>S: Validate active loan
    S->>DB: Set RETURNED and return timestamp
    S->>A: Append return event
    API-->>UI: Updated loan
  end
```

### 8.4 Platform administrator verifies audit integrity

```mermaid
sequenceDiagram
  autonumber
  actor Admin
  participant UI as Admin Dashboard
  participant API as NestJS Admin API
  participant G as Platform role guard
  participant S as Audit Service
  participant DB as PostgreSQL
  Admin->>UI: Open audit logs
  UI->>API: Request audit records
  API->>G: Verify ADMIN role
  G-->>API: Authorised
  API->>S: Retrieve audit records
  S->>DB: Read ordered chain records
  DB-->>S: Audit records
  S-->>API: Audit log page
  API-->>UI: Audit records
  Admin->>UI: Request chain verification
  UI->>API: Verify audit chain
  API->>G: Verify ADMIN role
  G-->>API: Authorised
  API->>S: Verify hashes and continuity
  S->>DB: Read chain
  DB-->>S: Chain data
  S-->>API: Verification result
  API-->>UI: Verification result
```

## 9. Workflow diagrams

### 9.1 End-to-end assistive-device access

```mermaid
flowchart TD
  Start([Start]) --> Auth[Register or sign in]
  Auth --> Browse[Browse available devices]
  Browse --> Details[View device details]
  Details --> Consent{Required consent granted?}
  Consent -- No --> Browse
  Consent -- Yes --> Submit[Submit request with idempotency key]
  Submit --> Valid{Request valid and device eligible?}
  Valid -- No --> Details
  Valid -- Yes --> Pending[Request: PENDING]
  Pending --> Review[Organisation reviews request]
  Review --> Decision{Decision}
  Decision -- Reject --> Rejected[Request: REJECTED]
  Rejected --> End([End])
  Decision -- Approve --> Approved[Request: APPROVED]
  Approved --> Loan[Create scheduled loan]
  Loan --> Handover[Record handover]
  Handover --> Active[Loan: ACTIVE]
  Active --> Return[Record return]
  Return --> Inspect[Inspect returned device]
  Inspect --> Safe{Safe and reusable?}
  Safe -- Yes --> Available[Device: AVAILABLE]
  Safe -- No --> Unavailable[Keep unavailable or retire]
  Available --> End
  Unavailable --> End
```

The unavailable branch describes an operational outcome only. A repair marketplace or repair-ticket workflow is not part of Phase 1.

### 9.2 Request lifecycle

```mermaid
stateDiagram-v2
  [*] --> PENDING: Beneficiary submits
  PENDING --> APPROVED: Organisation approves
  PENDING --> REJECTED: Organisation rejects
  PENDING --> CANCELLED: Beneficiary cancels when eligible
  PENDING --> EXPIRED: Request expires under applicable rules
  APPROVED --> [*]: Loan lifecycle takes over
  REJECTED --> [*]
  CANCELLED --> [*]
  EXPIRED --> [*]
```

### 9.3 Loan lifecycle

```mermaid
stateDiagram-v2
  [*] --> SCHEDULED: Approved request creates loan
  SCHEDULED --> ACTIVE: Organisation records handover
  SCHEDULED --> CANCELLED: Eligible cancellation
  ACTIVE --> RETURNED: Organisation records return
  ACTIVE --> ACTIVE: Remains active while overdue
  RETURNED --> [*]
  CANCELLED --> [*]
```

Overdue is derived when a loan is `ACTIVE` and its due date is earlier than the current time; it is not a stored loan status.

### 9.4 Device lifecycle

```mermaid
stateDiagram-v2
  [*] --> AVAILABLE: Device created and eligible
  AVAILABLE --> RESERVED: Allocated in approved workflow
  RESERVED --> ON_LOAN: Handover completed
  RESERVED --> AVAILABLE: Reservation released where permitted
  ON_LOAN --> PENDING_INSPECTION: Device returned
  PENDING_INSPECTION --> AVAILABLE: Inspection confirms safe reuse
  PENDING_INSPECTION --> IN_REPAIR: Inspection finds repair needed
  PENDING_INSPECTION --> RETIRED: Unsafe or retired
  IN_REPAIR --> AVAILABLE: Returned to service through authorised process
  IN_REPAIR --> RETIRED: Retired
  AVAILABLE --> RETIRED: Organisation retires device
  RESERVED --> RETIRED: Eligible retirement
```

This is a domain-level lifecycle view. Backend services and database constraints remain authoritative for the exact permitted transitions.

### 9.5 Organisation membership and access

```mermaid
flowchart TD
  U([Authenticated user]) --> M{Active membership?}
  M -- No --> Invite[ORG_ADMIN creates invitation]
  Invite --> Accept[Invitee accepts valid invitation]
  Accept --> Member[Membership created or activated]
  Member --> Role{Membership role}
  M -- Yes --> Role
  Role -- ORG_STAFF --> Staff[Operational permissions]
  Role -- ORG_ADMIN --> Admin[Operational and member-admin permissions]
  Staff --> Switch[Switch active organisation]
  Admin --> Switch
  Switch --> Check{Valid membership in selected tenant?}
  Check -- Yes --> Context[Use selected organisation context]
  Check -- No --> Deny[Reject organisation-scoped operation]
```

## 10. Security, privacy, and audit

- Server-side authentication and authorisation are mandatory; client route protection alone is insufficient.
- Platform role and organisation membership/permission checks are separate controls.
- Tenant-owned rows are protected by RLS. The runtime database role must not own protected tables or have `BYPASSRLS`.
- Passwords are hashed and refresh tokens are not stored in plaintext.
- Health-related justification is sensitive; consent must be recorded, data protected, and health data excluded from audit metadata.
- Audit records are append-only and hash-chained. Verification does not replace backups or access controls.
- Demo accounts and predictable demo credentials are for local development/testing only.

## 11. Acceptance and verification matrix

| Area | Acceptance checks |
|---|---|
| Authentication | Registration/login validation, consent enforcement, role assignment, token/cookie behaviour, protected access |
| Beneficiary | Browse available devices, view details, submit request, view own requests, cancel only eligible requests |
| Organisation | Tenant-scoped inventory, request decisions, loan transitions, inspections, membership restrictions |
| Platform admin | Admin-only audit access, chain verification, user status, organisation verification |
| Integrity | Date validation, duplicate prevention, loan overlap protection, immutable history |
| Client | Protected navigation, API integration, loading/empty/error states, production build |
| Security | Cross-tenant access denied; ordinary users cannot invoke platform-admin operations |

The current test commands and latest verified counts are recorded in `README.md` and `DASHBOARD_INTEGRATION_AND_QA.md`. Counts are snapshots and should be refreshed after the suite changes.

## 12. Traceability

| Requirement group | Use cases | Diagrams |
|---|---|---|
| FR-001–FR-007 Identity/access | UC-01 | Registration sequence; membership workflow |
| FR-008–FR-014 Beneficiary | UC-02 | Request sequence; end-to-end workflow |
| FR-015–FR-022 Organisation | UC-03–UC-06 | Organisation sequence; request, loan, device workflows |
| FR-023–FR-027 Platform administration | UC-07 | Audit verification sequence |
| FR-028–FR-032 Integrity | UC-02–UC-07 | Request and loan state diagrams |

## 13. Source-of-truth note

This document describes the Phase 1 scope reflected in the repository at review time. The implementation is authoritative for exact route names, DTO fields, permission strings, validation rules, and allowed state transitions. Where a diagram simplifies a technical detail, API source code, Prisma schema, and migrations take precedence. Update this SRS and its tests when the product scope or implementation changes.
