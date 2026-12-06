# Render Deployment Guide

This guide covers deploying Access-Loops on [Render](https://render.com) as an alternative production platform to Railway. Both Railway and Render deployment paths remain supported independently; this guide does not remove or modify any Railway configuration.

## Architecture on Render

| Component | Render Service | Source |
|-----------|---------------|--------|
| API (NestJS) | Web service (`node` environment) | `api/` |
| Client (React/Vite) | Static site | `client/` |
| Redis | Render managed Redis | `render.yaml` |
| PostgreSQL | **Not provisioned on Render** — existing Supabase PostgreSQL | External |

The production database remains Supabase PostgreSQL. No Render PostgreSQL database is provisioned. `DATABASE_URL` uses the restricted `accessloop_app` runtime account through the Supabase transaction pooler; `DIRECT_URL` uses the migration-owner `prisma` account for Prisma migrations only.

## 1. Render Account and Blueprint Setup

1. Create a Render account at https://render.com and connect your GitHub repository (https://github.com/Juniormaina/Access-Loops).
2. In the Render dashboard, create a new **Blueprint** and select the Access-Loops repository.
3. Render detects `render.yaml` at the repository root and proposes three services:
   - `accessloop-api` — Node.js web service
   - `accessloop-client` — Static site
   - `accessloop-redis` — Managed Redis
4. Review the proposed services and click **Apply**.

## 2. Supabase Database Preparation

Access-Loops uses Supabase PostgreSQL as the production database provider. No Render PostgreSQL is provisioned.

1. Provision a Supabase project and obtain:
   - **Transaction pooler connection string** for `DATABASE_URL` (application role `accessloop_app`, NOSUPERUSER, NOBYPASSRLS, RLS-bound).
   - **Migration-owner connection string** for `DIRECT_URL` (role `prisma`, superuser, used by Prisma migrations only).
2. Ensure the `accessloop_app` role exists with `NOSUPERUSER`, `NOCREATEDB`, `NOCREATEROLE`, `NOBYPASSRLS` and has `CONNECT` on the database and `USAGE` on the `public` schema.
3. Apply Prisma migrations using `DIRECT_URL` before enabling production traffic (see section 5).
4. Do not use the migration-owner (`prisma`) account as the application runtime account. The API connects exclusively via `DATABASE_URL` as `accessloop_app`.

## 3. Redis Setup

The `render.yaml` provisions a Render managed Redis service (`accessloop-redis`, starter plan). Render Redis supports:

- TLS (`rediss://`) connections
- Password authentication
- Connection pooling and reconnection via ioredis

The application's Redis requirements (ioredis, RateLimiterRedis for HTTP rate limiting, BullMQ for the notification queue) are compatible with Render Redis.

After Blueprint deployment, Render injects `REDIS_URL` into the API service automatically via the `fromService` reference in `render.yaml`. Verify the URL uses `rediss://` and includes a password. The production environment validator in `api/src/config/env.validation.ts:93` requires:
- A password in `REDIS_URL`
- TLS (`rediss://`) unless the hostname ends with `.railway.internal` (Render Redis hostnames do not end with `.railway.internal`, so TLS is required)

If Render Redis is not acceptable for your environment, use an external Redis (e.g. Upstash, Redis Cloud, or self-hosted) and set `REDIS_URL` manually as a secret environment variable in the Render dashboard. The URL must use `rediss://` with authentication in production.

## 4. Environment Variable Configuration

Render injects environment variables from `render.yaml`. Variables marked `sync: false` are secrets that must be entered in the Render dashboard after Blueprint creation. Never commit `.env` files — they are gitignored (`*.env*` except `.env.example`).

### Secrets (enter in Render dashboard, never commit)

| Variable | Description | Example |
|----------|-------------|---------|
| `DATABASE_URL` | Supabase transaction pooler connection string, `accessloop_app` role | `postgresql://accessloop_app:...@pooler.supabase.com:6543/accessloop?connection_limit=5&pool_timeout=10` |
| `DIRECT_URL` | Supabase migration-owner connection string, `prisma` role | `postgresql://prisma:...@db.supabase.com:5432/accessloop` |
| `REDIS_URL` | Render Redis connection string (auto-injected, verify `rediss://`) | `rediss://:password@hostname:port` |
| `JWT_ISSUER` | JWT issuer identifier | `https://api.example.com` |
| `JWT_AUDIENCE` | JWT audience identifier | `accessloop-api` |
| `JWT_ACCESS_KEY_BASE64` | Base64-encoded 32-byte JWT access signing key | base64 of 32 random bytes |
| `JWT_REFRESH_KEY_BASE64` | Base64-encoded 32-byte JWT refresh signing key | base64 of 32 random bytes |
| `CRYPTO_KEK_ID` | Key encryption key identifier | `prod-kek-1` |
| `CRYPTO_KEK_BASE64` | Base64-encoded 32-byte key encryption key | base64 of 32 random bytes |
| `CHAIN_HEAD_HMAC_KEY_BASE64` | Base64-encoded HMAC key for audit chain heads | base64 of 32 random bytes (optional, derived if absent) |
| `OBSERVE_APP_KEY` | NestJS Observe telemetry key (optional) | from `npx @nestjs/observe link` |
| `OBSERVE_APP_SECRET` | NestJS Observe telemetry secret (optional) | from `npx @nestjs/observe link` |

Generate 32-byte keys with: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`

### Non-secret variables (set in render.yaml)

| Variable | Value | Notes |
|----------|-------|-------|
| `NODE_ENV` | `production` | |
| `CORS_ORIGINS` | `https://accessloop-client.onrender.com` | Update after client deployment; comma-separated exact origins |
| `TRUST_PROXY_HOPS` | `1` | Render uses one load-balancer hop |
| `BODY_LIMIT` | `1048576` | 1 MB |
| `REQUEST_TIMEOUT_MS` | `15000` | 15 s |
| `LOG_LEVEL` | `info` | |
| `JWT_ACCESS_KEY_ID` | `access-current` | |
| `JWT_ACCESS_TTL_SECONDS` | `900` | 15 min |
| `JWT_REFRESH_TTL_SECONDS` | `2592000` | 30 days |
| `CRYPTO_KEY_PROVIDER` | `env` | |
| `THROTTLE_TTL_MS` | `60000` | 1 min |
| `THROTTLE_LIMIT` | `60` | 60 requests per TTL |
| `ALLOW_UNSAFE_DB_ROLE_FOR_TESTS` | `false` | Must be `false` in production |
| `TERMS_POLICY_VERSION` | `2026-01` | |
| `PRIVACY_POLICY_VERSION` | `2026-01` | |
| `PASSWORD_RESET_ENABLED` | `false` | |
| `REQUEST_MIN_DURATION_MINUTES` | `30` | |
| `REQUEST_MAX_DURATION_DAYS` | `30` | |
| `REQUEST_MIN_LEAD_MINUTES` | `0` | |
| `REQUEST_START_PAST_TOLERANCE_SECONDS` | `60` | |
| `REQUEST_OPEN_CAP_PER_USER` | `5` | |
| `REQUEST_APPROVAL_MINIMUM_CONDITION` | `FAIR` | |
| `HEALTH_DATA_POLICY_VERSION` | `2026-01` | |
| `NOTIFICATION_QUEUE_MAX_DEPTH` | `10000` | |
| `RETENTION_JUSTIFICATION_DAYS` | `365` | |
| `CHAIN_HEAD_SINK` | `file` | File-based audit chain head storage |
| `CHAIN_HEAD_FILE` | `./var/audit-chain-heads.jsonl` | Ephemeral on Render; consider S3 for durability |

### CORS_ORIGINS

After the client static site is deployed, obtain its Render URL (e.g. `https://accessloop-client.onrender.com`) and set `CORS_ORIGINS` on the API service to that origin. The API CORS configuration (`api/src/main.ts:51-64`) allows only the exact origins listed in `CORS_ORIGINS` with credentials enabled.

## 5. Migration Procedure (Prisma)

Do **not** run Prisma migrations automatically during application startup or build. The `render.yaml` build command runs `npm ci && npx prisma generate && npm run build` — it generates the Prisma client but does **not** run `prisma migrate deploy`.

Apply migrations before enabling production traffic:

1. In the Render dashboard, open the `accessloop-api` web service and click **Shell** (or use `rendershell` via the CLI).
2. Set `DIRECT_URL` in the shell environment (it is already configured as an env var on the service).
3. Run:

   ```bash
   cd api
   npx prisma migrate deploy
   ```

4. Verify migrations applied successfully, then enable traffic to the API service.

Rollback: Prisma migrations include rollback SQL in `api/prisma/migrations/*/rollback.sql`. To roll back a specific migration, apply its rollback SQL manually via `DIRECT_URL` using `psql` or the Supabase SQL editor.

## 6. API Deployment

1. Apply the Blueprint in the Render dashboard. Render builds the API from `api/` using:
   - Build: `npm ci && npx prisma generate && npm run build`
   - Start: `npm run start:prod` (`node dist/main`)
2. The API listens on `0.0.0.0` at the port Render assigns via the `PORT` environment variable.
3. After the build succeeds, run Prisma migrations (section 5) using `DIRECT_URL`.
4. Set `CORS_ORIGINS` to the client's Render URL once the client is deployed.
5. The API is reachable at `https://accessloop-api.onrender.com/api/v1/`.

## 7. Frontend Deployment

1. The client static site builds from `client/` using:
   - Build: `npm ci && npm run build` (`tsc -b && vite build`)
   - Publish path: `dist/`
2. `VITE_API_URL` is set in `render.yaml` to `https://accessloop-api.onrender.com/api/v1`. Update this value after the API service URL is known.
3. Client-side routing is handled by React Router. The SPA rewrite is configured in `render.yaml` under the `accessloop-client` static site (`/*` → `/index.html`), so deep links resolve without manual dashboard configuration.

## 8. CORS Configuration

The API CORS middleware (`api/src/main.ts:51-64`) validates `CORS_ORIGINS` at startup. It must include the deployed frontend origin exactly (e.g. `https://accessloop-client.onrender.com`). The validator rejects non-URL origins and non-http/https schemes.

If `CORS_ORIGINS` does not include the client origin, browser cross-origin requests from the frontend will fail. Update the API service environment variable in the Render dashboard and redeploy.

## 9. Health Checks

The API exposes a public health endpoint:

- `GET /api/v1/health` → HTTP 200 `{ "status": "ok" }`

It requires no authentication and exposes no secrets or infrastructure details. Render uses it via `healthCheckPath: /api/v1/health` in `render.yaml` to determine service health.

## 10. Smoke Tests

After deployment, verify:

### Registration

```bash
curl -X POST https://accessloop-api.onrender.com/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"StrongPass123!","fullName":"Test User","consents":[{"purpose":"TERMS_OF_SERVICE","policyVersion":"2026-01"},{"purpose":"PRIVACY_NOTICE","policyVersion":"2026-01"}]}'
```

Expected: HTTP 201 with `accessToken`.

### Login

```bash
curl -X POST https://accessloop-api.onrender.com/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"StrongPass123!"}'
```

Expected: HTTP 200 with `accessToken` and `expiresIn`.

### Authenticated request

```bash
curl https://accessloop-api.onrender.com/api/v1/users/me \
  -H "Authorization: Bearer <accessToken>" \
  -b "accessloop_refresh_token=<refreshCookie>"
```

Expected: HTTP 200 with user profile.

### Frontend

Open `https://accessloop-client.onrender.com` and verify registration, login, and device browsing work end to end.

## 11. Troubleshooting

| Symptom | Cause | Fix |
|---------|-------|-----|
| Build fails: `prisma generate` error | `DATABASE_URL` invalid or missing | Verify `DATABASE_URL` is a valid `postgresql://` URL |
| Start fails: `Missing required environment variable` | Required env var not set | Check Render dashboard env vars for the API service |
| Start fails: `DATABASE_URL role must be non-owner` | `DATABASE_URL` uses `prisma` superuser | Use `accessloop_app` role, not `prisma` |
| Start fails: `Production REDIS_URL must use authentication` | `REDIS_URL` missing password or not TLS | Verify `REDIS_URL` uses `rediss://` with a password |
| CORS errors from frontend | `CORS_ORIGINS` missing client origin | Set `CORS_ORIGINS` to the client's Render URL |
| Redis connection error | `REDIS_URL` not `rediss://` or unreachable | Verify Render Redis service is running and URL is correct |
| Migrations not applied | `prisma migrate deploy` not run | Run in Render shell with `DIRECT_URL` set |

### Validation errors at startup

The environment validator (`api/src/config/env.validation.ts`) throws on invalid configuration before Nest creates providers. Check the Render service logs for the specific validation error. Common issues:

- `CRYPTO_KEK_BASE64` must encode exactly 32 bytes
- `JWT_ACCESS_KEY_BASE64` / `JWT_REFRESH_KEY_BASE64` must encode exactly 32 bytes
- `DATABASE_URL` must use `postgres:` or `postgresql:` protocol
- `REDIS_URL` must use `redis:` or `rediss:` protocol
- `CORS_ORIGINS` must be comma-separated exact origins with `http:` or `https:` scheme

## 12. Rolling Back or Returning to Railway

Render deployment is independent of Railway. No Railway configuration was modified.

- **Roll back within Render**: In the Render dashboard, open the service and select a prior deployment under the **Deploys** tab, then click **Redeploy this commit**.
- **Return to Railway**: Continue using the existing Railway deployment configuration (unchanged). The `render.yaml` and `RENDER_DEPLOYMENT.md` are additive only. DNS can be pointed back to the Railway service at any time.

## Files Changed

- `render.yaml` (new) — Render Blueprint configuration
- `RENDER_DEPLOYMENT.md` (new) — This deployment guide
- `README.md` (updated) — Link to Render deployment guide

No existing Railway configuration, Prisma migrations, database credentials, or security controls were modified.
