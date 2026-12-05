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

Set `POSTGRES_PASSWORD` (e.g. in root `.env`, gitignored) before compose. Redis bound to localhost only.

```bash
docker run -d --name accessloop-pg -p 5433:5432 -e POSTGRES_PASSWORD=postgres postgres:16
docker run -d --name accessloop-redis -p 6379:6379 redis:7
psql -h localhost -p 5433 -U postgres -f infra/postgres/bootstrap.sql
```

Or use `docker-compose.yml` where supported.

### 2. Backend

```bash
cd api
cp .env.example .env
npm install
npx prisma generate
npx prisma migrate deploy
npm run db:seed
npm run db:seed:demo
npm run start:dev
```

### 3. Frontend

```bash
cd client
cp .env.example .env
npm install
npm run dev
```

Demo users (password `AccessLoop123!`): admin@, orgadmin@, staff@, beneficiary@accessloop.local. Local development/testing only; do not use in production. Demo seed disabled in production unless `ALLOW_DEMO_SEED=true`.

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
- `DEPLOYMENT.md` — deployment notes.
- `CONTRIBUTIONS.md` — contribution guidelines.

## Test Status

- Unit tests: 349 passing (25 suites)
- E2E tests: 19/19 passing (5 suites)
- Client unit: 3 passing (Vitest + RTL)
- Client E2E: 9 passing (Playwright)
- Build: passing
