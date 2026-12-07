# AccessLoop

African Assistive Technology Access Network connecting people with disabilities to accessible devices, verified suppliers, hospitals, rehabilitation centres, NGOs and repair technicians.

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

Auth: JWT access token + refresh cookie. `AuthContext` manages login/register/logout/refresh/me. API uses roles `prisma` (owner/migrations) and `accessloop_app` (RLS-bound).

## How it works

1. User registers/logs in → JWT issued.
2. Beneficiary browses AVAILABLE devices → creates request (consent + idempotency key).
3. Org staff/admin reviews requests → approves/rejects → handover loan → return.
4. Platform admin audits actions via audit logs and verifies chain.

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
   cd api && npm run db:seed:demo
   ```

   The demo seed is safe to re-run. It creates three organisations (one still
   awaiting verification), about 20 devices at every stage of the lending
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