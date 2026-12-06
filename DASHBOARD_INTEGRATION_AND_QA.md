# AccessLoop — Dashboard Integration, Testing & QA

> Integration of dashboards, end-to-end workflow testing, and bug fixes.
> Branch: `feature/dashboard-integration`
> Stack: Postgres 16 + Redis 7 (Docker), NestJS API (`:3000`), React/Vite client (`:5173`).

## Phase 0 — Provisioning & baseline

- Integration branch `feature/dashboard-integration` created off `main`.
- `docker-compose.yml` + `infra/postgres/bootstrap.sql` (roles `prisma`, `accessloop_app`).
- `api/.env` + `client/.env` configured (real secrets, ports 5433/6379).
- Postgres + Redis running; migrations applied; Prisma client generated.
- Category seed (`npm run db:seed`) + demo seed (`npm run db:seed:demo`).
- Demo users (all password `AccessLoop123!`): admin@, orgadmin@, staff@, beneficiary@.
- Bug fix #1: `NotificationsModule` did not export `DOMAIN_EVENT_PORT` → API failed to boot. Fixed.

## Phase 1 — Beneficiary dashboard

- API client (`src/lib/api.ts`, axios) reading `VITE_API_URL`, with auth + refresh-cookie handling.
- Auth context (`src/context/AuthContext.tsx`): login, register, logout, refresh, me, token storage.
- Protected route wrapper + redirect to `/login`.
- `LoginPage` → `POST /auth/login`; `RegisterPage` → `POST /auth/register` (consents).
- Vite dev proxy not added; relied on `VITE_API_URL` + CORS.
- Client `npm test` runs `vitest run`; `npm run build` runs `tsc -b && vite build`.
- Merged `BeneficiaryDashboard`, `DeviceDirectoryPage`, `DeviceDetailsPage` on shared `BeneficiaryLayout`.
- Live `GET /devices`, `GET /devices/:id`, `GET /categories`.
- Fixed dead nav links; added `MyRequestsPage` + `MyProfilePage`.
- "Request this device" → `POST /requests` (+ health-data consent + `Idempotency-Key`).
- Loading/empty/error states via `components/AsyncState.tsx`.
- "My requests" → `GET /requests` (+ cancel); "My profile" → `GET /users/me` + `PATCH /users/me`.

Beneficiary e2e smoke test passed (register/login → browse → detail → create request → view requests).

## Phase 2 — Organisation staff/admin dashboard

- Org dashboard shell with sidebar nav for `ORG_STAFF`/`ORG_ADMIN`.
- Inventory: `GET /org/devices`, create/update/retire devices.
- Requests: `GET /org/requests`, approve/reject.
- Loans: `GET /org/loans`, handover/return/cancel.
- Inspections: `POST /devices/:id/inspections`.
- Members/invitations (ORG_ADMIN): list, update role, invite, remove.
- Org switch via `POST /auth/switch-org`.
- Staff e2e passed (login → inventory → decide request → handover → return).

## Phase 3 — Platform admin integration and final verification

- Platform ADMIN dashboard: `GET /admin/audit-logs`, verify chain, user status, org verification.
- Consistent layout/nav across all three roles; role-based routing.
- Client test stack: Vitest + RTL (unit), Playwright (E2E).
- Full regression pass across user flows.

### Dashboard experiences and role-based access

- Beneficiary (`USER`): browse devices, request, view/cancel requests, profile.
- Organisation staff/admin (`ORG_STAFF`, `ORG_ADMIN`): inventory, requests, loans, inspections, members (admin).
- Platform administrator (`ADMIN`): audit logs, chain verification, user status, org verification.

## Integration architecture

- Client (React/Vite) → API (NestJS) via `VITE_API_URL` + CORS (`CORS_ORIGINS=http://localhost:5173`).
- Auth: JWT access token + refresh cookie; `AuthContext` manages login/register/logout/refresh/me.
- Database: Postgres 16 (Docker), host port 5433 → container 5432; Redis 7 on 6379.
- Prisma with roles `prisma` (owner/migrations) and `accessloop_app` (RLS-bound, NOBYPASSRLS).

## Technical Decisions & Environment Configuration

### 1. Docker and Service Provisioning
Docker Compose v2 configuration is maintained in `docker-compose.yml` for reproducible local environment setup. Docker Compose v2 (plugin) is now verified working on Ubuntu 26.04 with Docker Engine 29.1.3. PostgreSQL 16 and Redis 7 containers are started via `docker compose up -d postgres redis`, with health checks ensuring readiness before migrations run.

### 2. PostgreSQL Port Configuration
Host already runs PostgreSQL on port 5432. Docker PostgreSQL exposed on host port 5433, mapped to container port 5432. Connection host `localhost`, port `5433`; database configured via API env vars.

### 3. Row-Level Security (RLS) and Data Access
- Beneficiary users can read only devices satisfying availability policy (PostgreSQL RLS).
- Mutations restricted by org membership/permissions (NestJS application-level authorization).
- `accessloop_app` role has NOBYPASSRLS; `prisma` is superuser owner.

### 4. Demo Data and Database Seeding
`api/prisma/seed-demo.mjs`: fixed UUIDs, Prisma `upsert` (idempotent). Runs as owner role (DIRECT_URL). Demo credentials local-dev only.

### 5. Environment and Security Considerations
- Config in `api/.env` and `client/.env`.
- Secrets excluded via `.gitignore` (`.env*` except `.env.example`).
- Production needs secured env vars and credentials.

## Verification (actual results)

- `cd api && npm test`: 349 passed, 25 suites.
- `cd api && npm run test:e2e`: 19 passed, 5 suites.
- `cd client && npm run build`: passing (tsc -b + vite build).
- `cd client && npx vitest run`: 3 passed, 1 file.
- `cd client && npx playwright test`: 9 passed.

### Docker Compose v2 Verification (2026-12-05)

- Docker Engine: 29.1.3, Docker Compose: 2.40.3+ds1-0ubuntu1
- `docker compose config`: Valid configuration parsed
- `docker compose up -d postgres redis`: PostgreSQL 16 and Redis 7 started successfully with health checks
- PostgreSQL connectivity: `pg_isready -U prisma -d accessloop` ✓
- Restricted role `accessloop_app`: NOSUPERUSER, NOCREATEDB, NOCREATEROLE, NOBYPASSRLS ✓
- Database migrations: `npx prisma migrate deploy` — no pending migrations (already applied)
- API unit tests: 349 passing
- API e2e tests: 19 passing
- Client unit tests: 3 passing (Vitest + RTL)
- Client build: passing (tsc -b + vite build)
- Note: Only PostgreSQL and Redis services were started via Docker Compose; API and client were run locally for test verification.

## Outstanding / release-readiness

- README.md updated (setup, tests, demo users).
- CONTRIBUTIONS.md updated with Junior Maina entry.
- DEPLOYMENT.md added (API + client deployment notes).
- No screenshots captured; not fabricated.

## Screenshots

Screenshots are not included in this repository. Capture and store under `docs/screenshots/`:

- `landing.png` — landing page.
- `beneficiary-dashboard.png` — beneficiary dashboard.
- `device-detail.png` — device detail + request.
- `org-inventory.png` — organisation inventory.
- `org-requests.png` — org request decisions.
- `admin-audit.png` — platform admin audit logs.

These must be captured from a running instance; do not fabricate.

Verified: auth flows, beneficiary browse/request/profile, org inventory/requests/loans/inspections/members, platform audit logs. Known limitations: Playwright covers landing only; broader E2E flows manual. Release-ready for capstone submission pending documentation review.
