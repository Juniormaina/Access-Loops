# AccessLoop — Project Background and Scope

## 1. Project Background
AccessLoop is an Assistive Technology (AT) Access Network designed to bridge the gap between persons with disabilities or functional limitations who require assistive devices and the organizations that supply, loan, rent, inspect, and maintain them.

Across many healthcare systems and community support networks, assistive technology provisioning relies on fragmented spreadsheets, manual paper registers, and disconnected referral channels. As a result, usable devices sit idle in institutional storage while beneficiaries wait months for mobility, visual, hearing, or daily-living aids. AccessLoop provides a unified digital platform where beneficiaries, healthcare institutions, NGOs, donors, and certified suppliers coordinate device discovery, eligibility verification, borrowing, rental, inspection, and lifecycle maintenance.

---

## 2. Problem Statement
Persons requiring assistive devices face three recurring barriers when accessing timely support:
1. **Fragmented Inventory Visibility:** There is no centralized, real-time catalog showing which assistive devices are available, reserved, on loan, or under maintenance across partner organizations.
2. **Manual, Error-Prone Allocation Workflows:** Paper-based or ad-hoc approvals create bottlenecks, double-bookings under concurrent requests, and weak accountability over device handovers and returns.
3. **Lack of Lifecycle & Privacy Governance:** Device safety inspections, maintenance schedules, audit trails, and explicit beneficiary consent for sensitive health/accessibility records are rarely enforced consistently in legacy workflows.

AccessLoop addresses these gaps by combining a structured request-to-loan lifecycle engine with strict multi-tenant data isolation, immutable audit logging, and consent-first privacy controls.

---

## 3. Project Objectives

### 3.1 General Objective
To design, implement, and validate a secure, full-stack web platform (**AccessLoop**) that streamlines the discovery, allocation, lending, rental, and lifecycle management of assistive technology devices between beneficiaries and provider organizations.

### 3.2 Specific Objectives
1. **Centralized Assistive Device Catalog:** Enable provider organizations to register, categorize, and track assistive devices across explicit lifecycle states (`AVAILABLE`, `RESERVED`, `ON_LOAN`, `MAINTENANCE`, `RETIRED`).
2. **End-to-End Request & Loan Management:** Support beneficiaries in submitting assistive device requests and enable authorized staff to review, approve, fulfill, extend, and close device loans or rentals.
3. **Concurrency-Safe Allocation:** Prevent double-allocation of the same physical device when multiple requests are processed simultaneously.
4. **Inspection & Maintenance Tracking:** Enforce pre-loan and post-return device quality/safety inspections and track scheduled or corrective maintenance workflows.
5. **Multi-Tenant Security & Data Privacy:** Enforce role-based access control (RBAC), PostgreSQL Row-Level Security (RLS), explicit user consent tracking, data erasure/anonymization workflows, and immutable audit trails.

---

## 4. Project Scope

### 4.1 In Scope
* **User & Organization Management:** Registration, authentication (JWT access/refresh tokens), role assignment (Beneficiaries, Organization Staff/Admins, Platform Operators), and multi-tenant organization scoping.
* **Device Inventory & Catalog:** Full CRUD operations for assistive device listings, condition tracking, availability filtering, and cursor-based keyset pagination.
* **Request, Loan & Rental Lifecycle:** Request submission, eligibility/staff review, approval/rejection state transitions, handover confirmation, return processing, and overdue tracking.
* **Inspections & Maintenance:** Recording device inspection checklists before deployment and upon return, plus logging maintenance tickets.
* **Governance, Security & Compliance:** PostgreSQL Row-Level Security (`RLS`), idempotent state-changing API operations, structured audit logs, consent capture, and personal data erasure workflows.
* **Full-Stack Implementation & Verification:** Modular NestJS/Prisma/PostgreSQL backend (`api/`), React/TypeScript web client (`client/`), Docker Compose local infrastructure (`docker-compose.yml`), and automated unit and end-to-end test suites.

### 4.2 Out of Scope (Current Release)
* Native iOS and Android mobile applications (the web client is responsive, while native mobile apps remain a future enhancement).
* Direct third-party payment gateway settlement and automated insurance claim disbursements for paid rentals.
* Real-time IoT GPS/telemetry tracking hardware embedded inside physical assistive devices.
* Offline-first local storage synchronization for disconnected rural clinics.

---

## 5. Sustainable Development Goals (SDG) Alignment

AccessLoop directly contributes to the United Nations Sustainable Development Goals by improving equitable, safe, and sustainable access to assistive technology:

| UN SDG | Target Alignment | How AccessLoop Contributes |
| :--- | :--- | :--- |
| **SDG 3: Good Health and Well-Being** | **Target 3.8** — Achieve universal health coverage and access to quality essential health-care services and products. | Connects individuals with medically and functionally necessary assistive devices while enforcing pre-loan safety inspections and maintenance tracking. |
| **SDG 10: Reduced Inequalities** | **Target 10.2** — Empower and promote the social, economic, and political inclusion of all, irrespective of disability. | Lowers financial and logistical barriers through device borrowing and affordable rental models, expanding independent living and participation. |
| **SDG 12: Responsible Consumption and Production** | **Target 12.5** — Substantially reduce waste generation through prevention, reduction, repair, and reuse. | Extends the usable lifespan of assistive devices through structured refurbishment, inspection, and circular reuse across multiple beneficiaries. |
| **SDG 17: Partnerships for the Goals** | **Target 17.17** — Encourage and promote effective public, public-private, and civil society partnerships. | Provides a shared multi-tenant coordination network linking hospitals, NGOs, donors, and suppliers on a single interoperable platform. |