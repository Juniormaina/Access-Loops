# AccessLoop — Capstone Project Presentation Deck

**Project:** AccessLoop — Assistive Technology Access Network  
**Repository:** `https://github.com/Juniormaina/Access-Loops`  
**Team:**
- **Frontend Lead:** Eze Chimzurum
- **Backend Lead:** Sam Okello
- **Integration & QA Lead:** Junior Antony Maina
- **Documentation Lead:** Brian Kiptoo

---

## Slide 1: Title Slide
* **Title:** AccessLoop — Assistive Technology Access Network
* **Subtitle:** Connecting Persons with Disabilities to Verified Assistive Devices Through Borrowing, Rental, Inspection, and Lifecycle Coordination
* **Team & Roles:** Eze Chimzurum (Frontend), Sam Okello (Backend), Junior Antony Maina (Integration & QA), Brian Kiptoo (Documentation)
* **Speaker Notes:** Welcome everyone. Today we present AccessLoop, a full-stack multi-tenant web platform designed to streamline how persons with disabilities discover, borrow, rent, and maintain assistive technology devices.

---

## Slide 2: Project Introduction & Background
* **Context:** Millions of individuals with mobility, visual, hearing, or daily-living needs rely on assistive technology (AT) to live, learn, and work independently.
* **Current Reality:** Hospitals, NGOs, donors, and suppliers often manage assistive devices using fragmented spreadsheets and paper registers.
* **The Gap:** Usable devices sit idle in storage while beneficiaries face long delays, unclear availability, and inconsistent safety checks.
* **Our Solution:** AccessLoop centralizes device discovery, eligibility requests, allocation workflows, inspections, and repairs in one accessible platform.

---

## Slide 3: Problem Statement & Justification
* **Core Problems Addressed:**
  1. **Fragmented Visibility:** No real-time catalog of available, reserved, on-loan, or under-maintenance devices across partner institutions.
  2. **Manual Allocation Bottlenecks:** Paper workflows risk double-bookings under concurrent requests and lack clear status tracking.
  3. **Weak Lifecycle & Privacy Governance:** Inconsistent pre-loan safety inspections, missing maintenance logs, and unprotected sensitive user data.
* **Why AccessLoop Matters:** Replaces ad-hoc coordination with deterministic state machines, concurrency-safe allocation, audit logs, and strict role-based isolation.

---

## Slide 4: Project Objectives & SDG Alignment
* **Key Objectives:**
  * Provide a searchable catalog of assistive devices with real-time lifecycle states (`AVAILABLE`, `RESERVED`, `ON_LOAN`, `MAINTENANCE`, `RETIRED`).
  * Enable end-to-end request, approval, handover, return, and repair workflows.
  * Prevent duplicate device allocations under concurrent requests.
  * Enforce multi-tenant security, PostgreSQL Row-Level Security (RLS), consent tracking, and auditability.
* **UN SDG Alignment:**
  * **SDG 3 (Target 3.8):** Equitable access to safe, inspected health & assistive products.
  * **SDG 10 (Target 10.2):** Social and economic inclusion of persons with disabilities.
  * **SDG 12 (Target 12.5):** Circular reuse, refurbishment, and lifecycle extension of devices.
  * **SDG 17 (Target 17.17):** Multi-stakeholder partnerships across hospitals, NGOs, donors, and suppliers.

---

## Slide 5: System Requirements (`SRS.md` Summary)
* **Functional Requirements (`FR-01` – `FR-19`):**
  * **Identity & RBAC (`FR-01`–`FR-03`):** Secure registration/login and role enforcement across Beneficiary, Healthcare Institution, NGO, Supplier, Repair Technician, and Administrator.
  * **Requests & Referrals (`FR-04`–`FR-07`):** AT request submission, institutional referrals, scoped request queues, and lifecycle edits/cancellations.
  * **Inventory & Allocation (`FR-08`–`FR-14`):** Device CRUD, filtering, stock validation, concurrency-safe allocation, state machine enforcement, and audit trails.
  * **Repairs & Reporting (`FR-15`–`FR-19`):** Technician repair queues, diagnostics logging, refurbishment-to-inventory return, alerts, and summary metrics.
* **Non-Functional Requirements (`NFR-01` – `NFR-13`):**
  * Sub-2s API responsiveness, ACID transactional integrity, WCAG 2.1 AA accessibility (`aria-*`, keyboard navigation, contrast), password hashing, input sanitization, and `.env` secrets hygiene.

---

## Slide 6: System Design & Architecture
* **Three-Tier Multi-Tenant Architecture:**
  1. **Presentation Layer (`client/`):** React + TypeScript single-page web application with responsive, accessible UI components and role-aware views.
  2. **Application Layer (`api/`):** Modular NestJS REST API with JWT authentication, RBAC guards, idempotency middleware, state-machine validation, and structured audit logging.
  3. **Data & Isolation Layer (`PostgreSQL` + `Prisma`):** Relational schema with transactional locking and PostgreSQL Row-Level Security (`RLS`) policies isolating tenant records.

---

## Slide 7: Technologies Used
* **Frontend:** React, TypeScript, Vite, CSS/Tailwind responsive accessible layout (`WCAG 2.1 AA`).
* **Backend:** Node.js, NestJS, TypeScript, Prisma ORM, `class-validator` / `class-transformer`.
* **Database & Infrastructure:** PostgreSQL 16 (with Row-Level Security), Docker & Docker Compose (`docker-compose.yml`).
* **Testing & Quality:** Jest (unit, integration, and E2E suites), Vitest, ESLint, Prettier, Commitlint, GitHub Projects & PR code reviews.

---

## Slide 8: Implemented Features
* **Landing, Registration & JWT Authentication:** Role-aware onboarding and secure session handling.
* **Beneficiary Dashboard & Device Directory:** Searchable, filterable assistive device catalog with availability badges and detailed device specs.
* **Request, Approval & Loan Lifecycle:** Structured request creation, staff review, concurrency-safe device matching, handover, and return tracking.
* **Repair & Inspection Workflows:** Technician repair queue, diagnostic notes, and refurbishment-to-inventory restoration.
* **Governance & Compliance:** Immutable audit logs, consent capture, data erasure workflows, and multi-tenant RLS isolation.

---

## Slide 9: Testing Results & Verification
* **Backend & Infrastructure Verification (`npm test -- --runInBand`):**
  * Verified Prisma migrations (`npx prisma migrate deploy`) against Docker Compose-managed PostgreSQL (`localhost:5433`).
  * Automated Jest test suites validate authentication (`auth.e2e-spec.ts`), tenant isolation (`rls-context.e2e-spec.ts`), concurrency locking (`workflow-concurrency.e2e-spec.ts`), audit trails (`audit-verification.e2e-spec.ts`), device state transitions, consent enforcement, and idempotency.
* **Traceability:** All `19` Functional Requirements and `13` Non-Functional Requirements are mapped in `docs/requirements-traceability.md`.

---

## Slide 10: Challenges & Future Improvements
* **Engineering Challenges Overcome:**
  * Designing strict state transitions and transactional locking to prevent double-allocating devices during simultaneous approvals.
  * Aligning multi-tenant PostgreSQL RLS policies with Prisma query execution contexts.
  * Maintaining WCAG 2.1 AA keyboard navigation and clear validation feedback across forms.
* **Future Improvements:**
  * Native iOS/Android mobile companion apps with push notifications.
  * Integrated mobile money / payment gateway settlement for paid device rentals.
  * Offline-first caching for rural health outreach clinics with intermittent connectivity.