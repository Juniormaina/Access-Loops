# AccessLoop

African Assistive Technology Access Network connecting people with disabilities to accessible devices, verified suppliers, hospitals, rehabilitation centres, NGOs and repair technicians.
https://accessloop-client.onrender.com/
## Project structure

```
Access-Loops/
├── api/                 # NestJS backend
│   ├── prisma/          # schema, migrations, seeds
│   └── src/             # modules, guards, services
├── client/              # React/Vite frontend
│   ├── src/             # pages, components, context
│   └── e2e/             # Playwright tests
├── infra/postgres/      # bootstrap SQL
├── docker-compose.yml
├── README.md
├── DEPLOYMENT.md
├── CONTRIBUTIONS.md
└── DASHBOARD_INTEGRATION_AND_QA.md
```

## Features

- Role-based dashboards: Beneficiary (USER), Organisation staff/admin (ORG_STAFF/ORG_ADMIN), Platform admin (ADMIN).
- Device catalogue with categories, availability, request flow with health-data consent.
- Organisation inventory: create/update/retire devices, inspections, loans handover/return.
- Request decisions: approve/reject with idempotency.
- Membership management and org switching.
- Platform admin: audit logs, chain verification, user status, org verification.
- Row-level security on device reads; org-scoped mutations.

**Who can do what** — the actors and the features each one uses.

[![Who can do what](docs/diagrams/use-case-diagram.png)](docs/diagrams/use-case-diagram.png)

<sub>Click to enlarge · [Mermaid source](docs/diagrams/use-case-diagram.mmd)</sub>

**Organisation membership and access** — how a person joins an organisation and which organisation their actions apply to.

[![Organisation membership and access](docs/diagrams/workflow-membership-access.png)](docs/diagrams/workflow-membership-access.png)

<sub>Click to enlarge · [Mermaid source](docs/diagrams/workflow-membership-access.mmd)</sub>

## Tech stack

- Frontend: React + Vite + TypeScript, React Router, Axios.
- Backend: NestJS, Prisma, PostgreSQL 16, Redis 7, Argon2.
- Testing: Jest (API unit/e2e), Vitest + RTL (client unit), Playwright (client E2E).

## Architecture

```
┌──────────────┐     HTTP/JSON      ┌──────────────┐
│  React/Vite  │  ───────────────►  │  NestJS API  │
│  client:5173 │  ◄───────────────  │  api:3000    │
└──────────────┘                    └──────┬───────┘
                                           │
                    ┌──────────────────────┼──────────────┐
                    │                      │              │
              ┌─────▼─────┐         ┌──────▼──────┐  ┌───▼────┐
              │ Postgres16│         │   Redis 7   │  │ Prisma │
              │  :5433    │         │   :6379     │  │  ORM   │
              └───────────┘         └─────────────┘  └────────┘
```

**System architecture** — how the client, API, database and supporting services fit together.

[![System architecture](docs/diagrams/architecture.png)](docs/diagrams/architecture.png)

<sub>Click to enlarge · [Mermaid source](docs/diagrams/architecture.mmd)</sub>

Auth: JWT access token + refresh cookie. `AuthContext` manages login/register/logout/refresh/me. API uses roles `prisma` (owner/migrations) and `accessloop_app` (RLS-bound).

## How it works

1. User registers/logs in → JWT issued.
2. Beneficiary browses AVAILABLE devices → creates request (consent + idempotency key).
3. Org staff/admin reviews requests → approves/rejects → handover loan → return.
4. Platform admin audits actions via audit logs and verifies chain.

**End-to-end access** — the whole journey from sign-up to a returned, inspected device.

[![End-to-end access](docs/diagrams/workflow-end-to-end.png)](docs/diagrams/workflow-end-to-end.png)

<sub>Click to enlarge · [Mermaid source](docs/diagrams/workflow-end-to-end.mmd)</sub>

**Registration and sign-in** — what happens between the browser, API and database.

[![Registration and sign-in](docs/diagrams/sequence-registration.png)](docs/diagrams/sequence-registration.png)

<sub>Click to enlarge · [Mermaid source](docs/diagrams/sequence-registration.mmd)</sub>

Full requirements, business rules and a traceability matrix are in the [Software Requirements Specification and System Diagrams](AccessLoop_SRS_and_System_Diagrams.md).

## Setup

### 1. Database + Redis (Docker)

PostgreSQL and Redis are provided by `docker-compose.yml` (the single
recommended local setup path). Compose reads the root `.env` (gitignored, never
committed). PostgreSQL is exposed on `127.0.0.1:5433`; Redis on
`127.0.0.1:6379` (localhost only).

1. Copy the root `.env.example` to `.env`.
2. Set strong local values for `POSTGRES_PASSWORD` (administrative `prisma`
   superuser password) and `APP_DB_PASSWORD` (application `accessloop_app`
   password).
3. Configure `api/.env` from `api/.env.example`: `DATABASE_URL` must use
   `APP_DB_PASSWORD` and `DIRECT_URL` must use `POSTGRES_PASSWORD`; both point
   at `localhost:5433`.
4. Start PostgreSQL and Redis:

   ```bash
   docker compose up -d postgres redis
   ```

   The `accessloop_app` role is bootstrapped once by
   `infra/postgres/bootstrap.sh` from `APP_DB_PASSWORD` when the PostgreSQL
   data volume is first initialized.

5. Run database migrations:

   ```bash
   cd api
   npx prisma migrate deploy
   ```

6. Start the API and client:

   ```bash
   cd api && npm run start:dev
   cd client && npm run dev
   ```

7. Run the demo seed only when intentionally needed for local development:

   ```bash
   cd api
   node --env-file=.env prisma/seed-demo.mjs   # loads api/.env (Node 20.6+)
   ```

   (`npm run db:seed:demo` does the same, but only if the variables are
   already exported in your shell, because that script does not read `.env`.)

   The demo seed is safe to re-run. It creates three organisations (one still
   awaiting verification), 16 devices at every stage of the lending
   lifecycle (available, reserved, on loan, overdue, awaiting inspection, in
   repair), pending/approved/rejected requests, loans, inspections, consent
   history and a verifiable audit trail, so every dashboard has data. Extra
   demo beneficiaries: beneficiary2@ and beneficiary3@accessloop.local.

   Demo accounts and predictable demo credentials are for local
   development/testing only. The seed is disabled in production unless
   `ALLOW_DEMO_SEED=true`; never run it against a production database.

Deleting the `accessloop-pgdata` Docker volume destroys all local database
data. Recreating the volume gives a fresh database, but changing
`POSTGRES_PASSWORD` or `APP_DB_PASSWORD` does **not** change passwords in an
existing volume; recreate the volume to rotate bootstrap credentials.

### 2. Backend (manual, without Docker)

Requires a running PostgreSQL on `localhost:5433` and Redis on `localhost:6379`.

```bash
cd api
cp .env.example .env
# Set DATABASE_URL and DIRECT_URL to match your local database credentials.
npm install
npx prisma generate
npx prisma migrate deploy
npm run db:seed          # device categories (safe to rerun)
npm run start:dev
```


### 3. Frontend

```bash
cd client
cp .env.example .env
npm install
npm run dev
```

Demo users (password `AccessLoop123!`): admin@, orgadmin@, staff@, beneficiary@, beneficiary2@, beneficiary3@accessloop.local. Local development/testing only; do not use in production. Demo seed disabled in production unless `ALLOW_DEMO_SEED=true`.

## Demo walkthrough

This is the flow shown in the demo video. Follow it after
[Setup](#setup) with the demo seed loaded (step 7). If the device catalogue
says "0 available devices", the seed has not been run on the database the API
is using.

### Demo accounts

All demo accounts use the password `AccessLoop123!`.

| Role | Email | What you can do |
| --- | --- | --- |
| Beneficiary | `beneficiary@accessloop.local` | Browse devices, request one, track requests |
| Beneficiary | `beneficiary2@` / `beneficiary3@accessloop.local` | Same, with a loan already in progress |
| Organisation admin | `orgadmin@accessloop.local` | Decide requests, hand over and return loans, record inspections, manage members |
| Organisation staff | `staff@accessloop.local` | Same as above, without member management |
| Platform admin | `admin@accessloop.local` | Verify organisations, manage users, audit logs and chain verification |

Open two browser windows (or one normal and one private window) so you can be
the beneficiary and the organisation at the same time.

### 1. Request a device (beneficiary)

1. Open the landing page and read the **Terms of Service** and **Privacy
   Notice** from the buttons in the "Your trust comes first" section. New
   accounts must accept both on the sign-up form.
2. Sign in as `beneficiary@accessloop.local`. The dashboard has two shortcuts:
   find devices and track requests.
3. Open **Browse devices**. Search by name, or filter by category and minimum
   condition grade. Only available devices from verified organisations are
   listed.
4. Click a device (for example **Manual Wheelchair**) to see its condition and
   the organisation that owns it.
5. Choose a start and due date, optionally describe your need, and click
   **Request this device**. This records your consent for health-data
   processing and sends a unique key with the request, so a double click can
   never create a duplicate.
6. Open **My requests** to see the request as **Pending**.

**Request flow** — what the system does when a beneficiary submits a request.

[![Request flow](docs/diagrams/sequence-device-request.png)](docs/diagrams/sequence-device-request.png)

<sub>Click to enlarge · [Mermaid source](docs/diagrams/sequence-device-request.mmd)</sub>

**Request lifecycle** — the states a request moves through.

[![Request lifecycle](docs/diagrams/lifecycle-request.png)](docs/diagrams/lifecycle-request.png)

<sub>Click to enlarge · [Mermaid source](docs/diagrams/lifecycle-request.mmd)</sub>

### 2. Decide the request (organisation)

A beneficiary cannot approve their own request. Only the organisation that
owns the device can.

1. Sign in as `orgadmin@accessloop.local` (or `staff@accessloop.local`). The
   dashboard shows inventory, requests waiting for a decision and active or
   overdue loans.
2. Open **Requests to decide**. Pending requests are listed with the device and
   requested dates.
3. On the request, write a short reason (operational, not clinical), choose
   **Approve** or **Reject**, and click **Record decision**.
4. Back in the beneficiary window, **My requests** now shows **Approved** (or
   **Rejected**, with the reason).

**Decision, handover and return** — the full message flow for this stage and the next.

[![Decision, handover and return](docs/diagrams/sequence-decision-handover-return.png)](docs/diagrams/sequence-decision-handover-return.png)

<sub>Click to enlarge · [Mermaid source](docs/diagrams/sequence-decision-handover-return.mmd)</sub>

### 3. Hand over and return (organisation)

1. After approval the device is **Reserved** and a loan is **Scheduled**. Open
   **Loans** and click **Hand over** when the person collects the device. The
   loan becomes **Active** and the device **On loan**. Loans past their due date
   are flagged **Overdue**.
2. When the device comes back, click **Return** on the loan. The device becomes
   **Awaiting inspection**.
3. Open **Inventory**, click **Details** on that device and fill in **Record
   inspection**: condition grade, the checklist (structural integrity, wheels
   and brakes, cleanliness, accessories), whether it was sanitised, and notes.
   Click **Record inspection**. A passing device returns to **Available**; one
   that needs work can be sent for repair.

**Loan lifecycle** — the states a loan moves through.

[![Loan lifecycle](docs/diagrams/lifecycle-loan.png)](docs/diagrams/lifecycle-loan.png)

<sub>Click to enlarge · [Mermaid source](docs/diagrams/lifecycle-loan.mmd)</sub>

**Device lifecycle** — the states a device moves through.

[![Device lifecycle](docs/diagrams/lifecycle-device.png)](docs/diagrams/lifecycle-device.png)

<sub>Click to enlarge · [Mermaid source](docs/diagrams/lifecycle-device.mmd)</sub>

Device and loan lifecycle:

| Step | Request | Loan | Device |
| --- | --- | --- | --- |
| Beneficiary requests | Pending | none | Available |
| Organisation approves | Approved | Scheduled | Reserved |
| Handover | Approved | Active | On loan |
| Return | Approved | Returned | Awaiting inspection |
| Inspection recorded | Approved | Returned | Available (or In repair) |
| Organisation rejects | Rejected | none | Available |

### 4. Audit and verify (platform admin)

1. Sign in as `admin@accessloop.local`.
2. **Organisations** lists every organisation. *Kampala Disability Aid* is
   waiting for verification; verify or reject it.
3. **Users** lists accounts, and you can suspend one.
4. **Audit logs** shows every recorded action. Click **Verify Chain** and then
   **Verify** to check the hash chain. A valid chain reports "Chain verified
   successfully" with the number of entries checked, proving no record was
   altered.

**Audit verification** — how the hash chain is checked.

[![Audit verification](docs/diagrams/sequence-audit-verification.png)](docs/diagrams/sequence-audit-verification.png)

<sub>Click to enlarge · [Mermaid source](docs/diagrams/sequence-audit-verification.mmd)</sub>

### What the demo data contains

- **Organisations:** Community Health Support (the organisation you manage with
  the org accounts), Kigali Mobility Hospital, and Kampala Disability Aid
  (pending verification).
- **Devices:** 16 across mobility, hearing and visual support, including
  available, reserved, on-loan, awaiting-inspection and in-repair examples.
- **Requests and loans:** three pending requests to decide, two active loans
  (one overdue), one scheduled loan, one returned loan awaiting inspection, and
  one rejected request with a reason.

### Troubleshooting

| Symptom | Fix |
| --- | --- |
| "0 available devices" or empty dashboards | Run the demo seed against the same database the API uses (step 7 of Setup), then restart the API. |
| `node --env-file` is not recognised | Use Node 20.6 or newer (`node -v`). |
| The seed refuses to run | It is blocked in production. For a demo or staging database only, set `ALLOW_DEMO_SEED=true` and `NODE_ENV=production`. |
| Seed cannot write to the database | Set `DIRECT_URL` in `api/.env` to the owner (`prisma`) connection, not the restricted `accessloop_app` one. |
| A request does not appear in the queue | Requests are only shown to the organisation that owns the device. Sign in as that organisation. |

## Tests

```bash
cd api && npm test          # 349 unit
cd api && npm run test:e2e  # 19 e2e
cd client && npm test           # vitest run (unit)
cd client && npm run build      # tsc -b && vite build
cd client && npm run test:e2e   # playwright
```

## Documentation

- `DASHBOARD_INTEGRATION_AND_QA.md` — integration & QA report.
- `DEPLOYMENT.md` — deployment notes (Railway and general).
- `RENDER_DEPLOYMENT.md` — Render deployment guide.
- `CONTRIBUTIONS.md` — contribution guidelines.

## Test Status

- Unit tests: 349 passing (25 suites)
- E2E tests: 19/19 passing (5 suites)
- Client unit: 3 passing (Vitest + RTL)
- Client E2E: 9 passing (Playwright)
- Build: passing

## Screenshots

### Landing & Authentication
| Screen | Preview | Screen | Preview |
| --- | --- | --- | --- |
| **01. Landing Page** | ![Landing Page](docs/assets/01_landing.png) | **02. Login** | ![Login](docs/assets/02_login.png) |

### Beneficiary Portal
| Screen | Preview | Screen | Preview |
| --- | --- | --- | --- |
| **03. Beneficiary Dashboard** | ![Beneficiary Dashboard](docs/assets/03_beneficiary_dashboard.png) | **04. Device Catalogue** | ![Device Catalogue](docs/assets/04_device_catalogue.png) |
| **05. Device Request Form** | ![Device Request Form](docs/assets/05_device_request_form.png) | **06. My Requests** | ![My Requests](docs/assets/06_my_requests.png) |

### Organisation Portal
| Screen | Preview | Screen | Preview |
| --- | --- | --- | --- |
| **07. Organisation Dashboard** | ![Organisation Dashboard](docs/assets/07_org_dashboard.png) | **08. Organisation Inventory** | ![Organisation Inventory](docs/assets/08_org_inventory.png) |
| **09. Requests Queue** | ![Organisation Requests Queue](docs/assets/09_org_requests_queue.png) | **10. Active Loans** | ![Organisation Loans](docs/assets/10_org_loans.png) |
| **11. Organisation Members** | ![Organisation Members](docs/assets/11_org_members.png) | | |

### Platform Admin & Audit Verification
| Screen | Preview | Screen | Preview |
| --- | --- | --- | --- |
| **12. Admin Dashboard** | ![Admin Dashboard](docs/assets/12_admin_dashboard.png) | **13. Audit Logs** | ![Admin Audit Logs](docs/assets/13_admin_audit_logs.png) |
| **14. Audit Hash-Chain Verification** | ![Admin Verify Chain](docs/assets/14_admin_verify_chain.png) | **15. User Management** | ![Admin Users](docs/assets/15_admin_users.png) |
| **16. Organisation Management** | ![Admin Organisations](docs/assets/16_admin_organisations.png) | | |
