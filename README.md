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
