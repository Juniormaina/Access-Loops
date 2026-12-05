# Deployment

## API (NestJS)

- Build: `cd api && npm ci && npx prisma generate && npm run build`
- Run: `node dist/main.js` (or via PM2/Docker)
- Required env: `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET`, `CORS_ORIGINS`, SMTP/AWS as configured
- Run migrations: `npx prisma migrate deploy` before start
- Health: `GET /health`

## Client (Vite)

- Build: `cd client && npm ci && npm run build` → `dist/`
- Serve `dist/` via nginx/CDN; set `VITE_API_URL` at build time
- Ensure CORS_ORIGINS on API includes client origin
