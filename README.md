# AccessLoop

African Assistive Technology Access Network connecting people with disabilities to accessible devices, verified suppliers, hospitals, rehabilitation centres, NGOs and repair technicians.

## Structure

- `client/` — React frontend (Vite)
- `api/` — NestJS backend

## Setup

### Backend
```
cd api
cp .env.example .env
npm install
npx prisma generate
npm run start:dev
```

### Frontend
```
cd client
cp .env.example .env
npm install
npm run dev
```

## Tests
```
cd api && npm test
cd client && npm run build
```

## Test Status
- Unit tests: 349 passing (25 suites)
- E2E tests: 19/19 passing (5 suites)
- Build: passing (`npm run build`)
