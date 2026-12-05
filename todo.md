# AccessLoop — Dashboard Integration & QA — TODO

> Integration of dashboards, end-to-end workflow testing, and bug fixes.
> Branch: `feature/dashboard-integration`
> Stack: Postgres 16 + Redis 7 (Docker), NestJS API (`:3000`), React/Vite client (`:5173`).

## Legend

- [ ] todo  [~] in progress  [x] done  [!] blocked

---

## Phase 0 — Provisioning & baseline (done)

- [x] Integration branch `feature/dashboard-integration` off `main`
- [x] `docker-compose.yml` + `infra/postgres/bootstrap.sql` (roles `prisma`, `accessloop_app`)
- [x] `api/.env` + `client/.env` (real secrets, ports 5433/6379)
- [x] Postgres + Redis running; migrations applied; Prisma client generated
- [x] Category seed (`npm run db:seed`) + demo seed (`npm run db:seed:demo`)
- [x] Demo users (all password `AccessLoop123!`):
  - `admin@accessloop.local` (platform ADMIN)
  - `orgadmin@accessloop.local` (ORG_ADMIN of Community Health Support)
  - `staff@accessloop.local` (ORG_STAFF)
  - `beneficiary@accessloop.local` (USER)
- [x] **Bug fix #1**: `NotificationsModule` did not export `DOMAIN_EVENT_PORT` → API failed to boot. Fixed by exporting the token.

## Phase 1 — Beneficiary dashboard (done)

Goal: merge the beneficiary dashboard branch, connect it to the live API, wire auth + protected routes.

### Frontend foundation

- [x] API client (`src/lib/api.ts`, axios) reading `VITE_API_URL`, with `Authorization` + refresh-cookie handling
- [x] Auth context (`src/context/AuthContext.tsx`): login, register, logout, refresh, `me`, token storage
- [x] Protected route wrapper + redirect to `/login`
- [x] Wire `LoginPage` → `POST /auth/login` (replace placeholder)
- [x] Wire `RegisterPage` → `POST /auth/register` (consents: TERMS_OF_SERVICE + PRIVACY_NOTICE, policy versions from env)
- [x] Add Vite dev proxy (`/api` → `:3000`) or rely on `VITE_API_URL` + CORS — relied on `VITE_API_URL` + CORS (`CORS_ORIGINS=http://localhost:5173`)
- [x] `client/scripts/test-client.mjs` referenced by `npm test` is missing → added a real `tsc -b` type-check

### Beneficiary pages (from `feature/beneficiary-dashboard-devices`)

- [x] Merge `BeneficiaryDashboard`, `DeviceDirectoryPage`, `DeviceDetailsPage` into `main` integration (rebuilt on shared `BeneficiaryLayout`)
- [x] Replace hardcoded `data/devices.ts` with live `GET /devices`, `GET /devices/:id`, `GET /categories`
- [x] Fix dead nav links (`/beneficiary/requests`, `/beneficiary/profile`) — added `MyRequestsPage` + `MyProfilePage`
- [x] Wire "Request this device" → `POST /requests` (+ health-data consent + `Idempotency-Key`)
- [x] Loading / empty / error states for all data fetches (`components/AsyncState.tsx`)
- [x] Wire "My requests" → `GET /requests` (+ cancel); "My profile" → `GET /users/me` + `PATCH /users/me`

### Verification

- [x] Beneficiary e2e: register/login → browse → detail → create request → view my requests (live smoke test passed)
- [x] `cd client && npm run build` passes
- [x] `cd api && npm test` (349) + `npm run test:e2e` (19) pass

## Phase 2 — Organisation staff/admin dashboard

- [x] Org dashboard shell (sidebar nav) for ORG_STAFF/ORG_ADMIN
- [x] Inventory: `GET /org/devices`, create device `POST /devices`, update/retire
- [x] Requests to decide: `GET /org/requests`, approve/reject (`POST /requests/:id/approve|reject`)
- [x] Loans: `GET /org/loans`, handover/return/cancel
- [x] Inspections: `POST /devices/:id/inspections`
- [x] Members / invitations (ORG_ADMIN): list, update role, invite, remove
- [x] Org switch (`POST /auth/switch-org`) when user belongs to multiple orgs
- [x] Verification: staff e2e (login → see org inventory → decide request → handover loan → return)

### Verification

- [x] `cd client && npm run build` passes
- [x] `cd api && npm test` (349) + `npm run test:e2e` (19) pass

## Phase 3 — Finalise (all three integrated)

- [x] Platform ADMIN dashboard (`GET /admin/audit-logs`, verify chain, user status, org verification)
- [x] Consistent layout/nav across all three roles; role-based routing
- [~] Full regression pass across all user flows
- [ ] Full regression pass across all user flows
- [ ] Update `README.md` (features, screenshots, setup incl. docker stack + demo seed)
- [ ] Update `CONTRIBUTIONS.md`
- [ ] `DEPLOYMENT.md` (api + client) if deploying

---

## Notes / decisions

- Docker Compose plugin unavailable → containers started via `docker run` (compose file kept for reference).
- System Postgres 18 occupies `:5432` → Docker Postgres mapped to `:5433`.
- RLS: beneficiary can `SELECT` only `AVAILABLE` devices; mutations require org membership/permissions.
- Demo data is idempotent (fixed UUIDs) via `prisma/seed-demo.mjs`.
