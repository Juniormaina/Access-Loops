AccessLoop: Assistive Technology Access Network 

Final Capstone Project Report 

Repository:  https://github.com/Juniormaina/Access-Loops 

Project Track: Full-Stack Software Engineering Capstone 

Document Version: 1.0 

Date:  5th December 2026 

Team Contributions & Sign-Off 

Documentation & Requirements Lead: BRIAN KIPTOO— Project Background & Scope (#31), Software Requirements Specification (#27), Requirements Traceability Matrix (#28), and Final Report Compilation (#29). 

Backend Lead: SAM OKELLO — NestJS modular API, Prisma database schema, Row-Level Security (RLS) context, cryptographic/consent/erasure services, background workers, and concurrency-safe loan/inspection workflows. 

Frontend Lead: EZE CHIMZURUM— React + TypeScript client interface, responsive accessible UI components, role-based dashboards, and API integration. 

Integration & QA Lead: JUNIOR ANTONY MAINA — End-to-end test suites (auth, RLS isolation, concurrency, audit verification), database migrations/seeding, and deployment verification. 

Chapter 1: Introduction and Project Background 

1.1 Background 

Access to appropriate assistive technology (AT)—such as mobility aids, hearing and visual devices, communication boards, and ergonomic supports—significantly improves independence, education, employment, and community participation for persons with disabilities and individuals recovering from injury or illness. Despite growing awareness, the ecosystem connecting people who need assistive devices with institutions that supply, fund, inspect, or refurbish them remains fragmented. 

In many communities, beneficiaries, caregivers, healthcare facilities, non-governmental organizations (NGOs), equipment suppliers, and repair technicians coordinate through disconnected spreadsheets, paper registers, phone calls, and ad-hoc messaging. As a result, available devices sit idle in storage while urgent requests stall, device maintenance histories are lost, and organizations struggle to verify whether donated or loaned equipment reached eligible recipients safely. 

1.2 Project Overview 

AccessLoop (Assistive Technology Access Network) is a full-stack web application built to unify assistive technology request intake, device inventory management, organizational coordination, loan/allocation lifecycles, inspection/refurbishment workflows, and verifiable audit trails within a single auditable platform. 

1.3 Scope of the Project 

In Scope: 

Multi-role user authentication, organizational membership, and Role-Based Access Control (RBAC) with database-level Row-Level Security (RLS). 

Assistive technology request submission, triage, and status tracking. 

Device catalog, category classification, condition tracking, and availability management. 

Concurrency-safe device loan/allocation workflows (requests, loans) with strict state-machine validation. 

Inspection, maintenance, and refurbishment tracking (inspections). 

Privacy compliance primitives including explicit user consent tracking (consents), field-level encryption/hashing (crypto), and right-to-erasure workflows (erasure). 

Asynchronous background job processing (jobs, worker.ts), stakeholder notifications (notifications), and tamper-evident audit logging (audit). 

Out of Scope: 

Formal clinical diagnosis or medical prescription issuance. 

Direct financial payment processing, mobile money gateways, or escrow settlement. 

Physical logistics/courier fleet GPS tracking. 

Chapter 2: Problem Statement and Objectives 

2.1 Problem Statement 

Current assistive technology distribution and refurbishment workflows suffer from four operational bottlenecks: 

Fragmented Visibility: Beneficiaries and healthcare referrers lack real-time visibility into which assistive devices are available across NGOs and suppliers. 

Allocation Conflicts & Tracking Gaps: Manual tracking leads to double-allocation of scarce devices, unclear loan/return states, and unverified handoffs. 

Untracked Maintenance & Refurbishment: Devices returned from loans or donations often lack structured inspection logs, delaying refurbishment and safe reissue. 

Data Privacy & Accountability Risks: Assistive technology requests involve sensitive personal and functional accessibility data that require strict access isolation, consent management, and auditability. 

2.2 General Objective 

To design, implement, and evaluate AccessLoop, a secure, accessible, and auditable web platform that streamlines assistive technology request management, device allocation/loaning, and inspection/refurbishment across beneficiaries, healthcare institutions, NGOs, suppliers, and repair technicians. 

2.3 Specific Objectives 

O1 — Multi-Stakeholder Access & Isolation: Implement secure authentication, RBAC, and tenant/role-scoped data isolation across all six system user roles. 

O2 — Structured Request & Inventory Management: Enable beneficiaries to submit categorized AT requests and allow suppliers/NGOs to maintain accurate, searchable device inventories. 

O3 — Concurrency-Safe Allocation & Loan Lifecycle: Enforce deterministic state transitions and transactional locking so a device unit cannot be concurrently allocated to multiple active requests. 

O4 — Inspection & Refurbishment Loop: Provide repair technicians with structured inspection workflows to certify device readiness or flag units for repair/retirement. 

O5 — Privacy, Consent & Auditability: Incorporate consent records, cryptographic protections, data erasure workflows, and verifiable audit logs for every critical state change. 

O6 — Accessibility & Usability: Deliver a responsive React web interface aligned with WCAG 2.1 AA principles for keyboard and screen-reader accessibility. 

Chapter 3: Literature Review and Related Work 

3.1 Assistive Technology Ecosystems and Circular Reuse 

Global health and disability frameworks—notably the World Health Organization (WHO) and UNICEF Global Report on Assistive Technology—highlight that affordability, supply-chain fragmentation, and lack of maintenance/refurbishment infrastructure are primary barriers to assistive technology access, particularly in low- and middle-income contexts. Circular AT models (collecting, inspecting, refurbishing, and re-loaning gently used devices) substantially lower per-beneficiary costs, provided software systems track device condition, hygiene/safety inspections, and chain of custody. 

3.2 Review of Existing Solutions 

Platform / Approach 

Strengths 

Limitations Addressed by AccessLoop 

Manual Spreadsheets & Paper Registers 

Zero setup cost; familiar to small community clinics. 

No concurrency control, prone to double-booking, no audit trail, and weak privacy controls. 

Generic E-Commerce / Classified Portals 

Good catalog search and listing photos. 

Lacks institutional referral workflows, clinical/functional matching, loan/return lifecycles, and repair tracking. 

Enterprise Hospital ERP / Asset Systems 

Strong inventory and maintenance tracking. 

Heavy licensing cost, single-organization silos (poor cross-NGO/supplier collaboration), and complex UIs unsuitable for community beneficiaries. 

AccessLoop (Proposed System) 

Purpose-built multi-organization AT network combining request intake, concurrency-safe loans, inspection workflows, RLS privacy, and accessible UI. 

Scoped to web coordination (relies on partner organizations for physical last-mile delivery). 

3.3 Key Design Takeaways from Literature 

Reviewing existing tools informed three core architectural choices in AccessLoop: 

Closed-Loop Lifecycle: Treating devices as reusable assets that cycle between Available $\rightarrow$ Loaned/Allocated $\rightarrow$ Returned $\rightarrow$ Under Inspection/Refurbishment $\rightarrow$ Available. 

Privacy-by-Design: Combining application-level RBAC with database-level Row-Level Security (rls-context), explicit consents, and erasure workflows because disability-related data is sensitive. 

Verifiable Audit Logs: Recording immutable actor, timestamp, and state-transition logs (audit) to build trust among donors, NGOs, and healthcare institutions. 

Chapter 4: Requirements Analysis 

4.1 Stakeholder Roles and Responsibilities 

Beneficiary (and Authorized Caregiver): Creates and manages AT requests, tracks status updates, views loan terms, and confirms device receipt. 

Healthcare Institution: Submits or endorses functional/clinical referrals (within non-diagnostic scope) and verifies suitability notes. 

NGO (Non-Governmental Organization): Coordinates community distribution programs, reviews requests, manages organizational device pools, and approves loans/allocations. 

Supplier: Lists new or refurbished assistive devices, maintains stock quantities/specifications, and fulfills approved allocations. 

Repair Technician: Conducts pre-issue and post-return device inspections, logs diagnostic/repair findings, and updates readiness statuses. 

System Administrator: Manages users, organizations, roles, categories, system health, and audit oversight. 

4.2 Summary of Functional Requirements (FR-01 – FR-19) 

Full specifications are documented in SRS.md and mapped in docs/requirements-traceability.md: 

Authentication & RBAC (FR-01–FR-03): Secure registration/login, role enforcement across all six roles, profile management, and admin account controls. 

Requests & Referrals (FR-04–FR-07): Categorized AT request creation, institutional referral notes, role-scoped request queues, and pending-request edits/cancellation. 

Device Inventory (FR-08–FR-10): Device creation/archiving, multi-criteria filtering (category, condition, status, location), and zero-stock allocation prevention. 

Matching, Loans & Fulfillment (FR-11–FR-14): Device-to-request matching/loaning, strict state-machine validation, concurrency locking against double-allocation, and audit trail recording. 

Inspection & Refurbishment (FR-15–FR-17): Technician inspection queues, diagnostic/condition logging, and returning certified devices to available inventory. 

Notifications & Reporting (FR-18–FR-19): Stakeholder status notifications and summary operational metrics. 

4.3 Summary of Non-Functional Requirements (NFR-01 – NFR-13) 

Usability & Accessibility (NFR-01, NFR-11–NFR-13): Intuitive multi-step workflows, WCAG 2.1 AA alignment (semantic HTML, contrast, focus indicators, ARIA labels), keyboard navigation, and inline error clarity. 

Performance & Scalability (NFR-02, NFR-06): Sub-2-second response targets for standard operations and cursor/keyset pagination (keyset-pagination.ts) for scalable dataset traversal. 

Reliability & Data Integrity (NFR-03, NFR-04, NFR-05): Atomic database transactions, modular NestJS/React architecture, and reproducible environment setup. 

Security & Privacy (NFR-07–NFR-10): Strong password hashing, server-side authorization + RLS, strict input validation/sanitization, and .env secret isolation. 

Chapter 5: System Analysis and Design 

5.1 Core Workflow State Machines 

AccessLoop enforces deterministic state transitions on the server to prevent invalid jumps or race conditions: 

[AT Request Lifecycle] 
Pending ──► Under Review ──► Matched / Approved ──► Fulfilled / Active Loan ──► Completed 
   │              │                   │ 
   └──► Cancelled └──► Rejected       └──► Cancelled 
 
[Device & Inspection Lifecycle] 
Available ──► Reserved / Allocated ──► On Loan ──► Returned (Inspection Pending) 
                                                        │ 
                                        ┌───────────────┴───────────────┐ 
                                        ▼                               ▼ 
                               Refurbished / Ready             Unrepairable / Retired 
                               (Returns to Available) 
 

5.2 Key Sequence Flow: Concurrency-Safe Device Loan Allocation 

Coordinator selects an open Request and an Available Device. 

Client sends POST /loans (or allocation transition request) with authentication token. 

NestJS Guard validates user session, role permissions, and organizational RLS context. 

Service opens an atomic database transaction, locks the target Device row, verifies status === AVAILABLE, creates the Loan record, updates Device and Request states, writes an Audit log entry, and enqueues an asynchronous Notification job. 

If a second concurrent request attempts to allocate the same device simultaneously, the transaction isolation / state check rejects the conflicting request with 409 Conflict. 

Chapter 6: System Architecture and Database Design 

6.1 Three-Tier Modular Architecture 

AccessLoop follows a decoupled client-server architecture separated into client/ and api/ within a unified repository: 

┌─────────────────────────────────────────────────────────────────┐ 
│                    Presentation Layer (client/)                  │ 
│   React + TypeScript SPA | Accessible Components | Role Pages    │ 
└───────────────────────────────┬─────────────────────────────────┘ 
                                │ HTTPS / REST JSON (BigInt-safe) 
┌───────────────────────────────▼─────────────────────────────────┐ 
│                  Application Layer (api/src/)                    │ 
│  NestJS Modular Monolith:                                        │ 
│  • Auth & RBAC Guards    • Requests & Loans   • Inspections      │ 
│  • Organisations & Users • Devices & Categories                  │ 
│  • Consents, Crypto & Erasure (Privacy)  • Audit & Health        │ 
└───────────────┬───────────────────────────────┬─────────────────┘ 
                │ Prisma ORM + RLS Context      │ Job Queue 
┌───────────────▼───────────────┐ ┌─────────────▼─────────────────┐ 
│   Data Layer (PostgreSQL)     │ │ Background Worker (worker.ts) │ 
│   • Relational Tables         │ │ • Async Jobs (jobs/)          │ 
│   • Row-Level Security (RLS)  │ │ • Notifications               │ 
└───────────────────────────────┘ └───────────────────────────────┘ 
 

6.2 Backend Domain Modules (api/src/) 

Identity & Access: auth/ (authentication, tokens/sessions, guards), users/ (user profiles and roles), organisations/ (healthcare institutions, NGOs, suppliers, and repair hubs). 

Core Assistive Technology Operations: categories/ (AT device taxonomy), devices/ (device catalog, condition, and availability), requests/ (beneficiary AT requests and referrals), loans/ (device allocation and loan lifecycle), inspections/ (technician inspection and refurbishment records). 

Governance, Privacy & Compliance: audit/ (immutable action and state-change logging), consents/ (explicit data-processing consent management), crypto/ (cryptographic utilities for sensitive fields/tokens), erasure/ (data minimization and right-to-erasure processing). 

Infrastructure & Cross-Cutting: prisma/ (database client and RLS context binding), common/ (keyset pagination, validation pipes, BigInt JSON serialization interceptor), jobs/ & worker.ts (asynchronous background processing), notifications/ (user alerts), config/ & health/ (environment validation and readiness checks). 

6.3 Database Design Highlights 

ORM & Schema Management: Managed via Prisma (api/prisma/schema.prisma) with declarative relations, foreign-key constraints, and indexed lookup columns for keyset pagination. 

Row-Level Security (RLS): Database queries execute within a scoped RLS context (rls-context), ensuring users and organizations can only read or mutate records authorized for their tenant/role even at the SQL layer. 

BigInt Serialization: Database identifiers using 64-bit integers are safely serialized to JSON via bigint-json.interceptor.ts. 

Chapter 7: Implementation and Technologies Used 

7.1 Technology Stack 

Layer 

Technologies & Tools 

Purpose 

Frontend (client/) 

React, TypeScript, Vite, CSS (App.css, index.css) 

Component-based SPA, role-specific pages (pages/), reusable accessible UI (components/). 

Backend (api/) 

Node.js, NestJS, TypeScript 

Modular REST API, dependency injection, validation pipes, interceptors, and background worker (worker.ts). 

Database & ORM 

PostgreSQL, Prisma ORM 

Relational persistence, migrations, transactional locking, and Row-Level Security (RLS). 

Testing & Quality 

Jest, Vitest, ESLint, Prettier, Commitlint 

Unit specs (*.spec.ts), E2E integration suites (api/test/*.e2e-spec.ts), code formatting, and conventional commits. 

Version Control & CI 

Git, GitHub, GitHub Projects 

Feature-branch workflow, Pull Request reviews, issue tracking, and traceability. 

7.2 Key Implementation Details 

Modular NestJS Architecture: Each domain capability is encapsulated in its own NestJS module (auth, devices, requests, loans, inspections, audit, etc.) with DTO validation pipes and structured error responses. 

Keyset Pagination (api/src/common/pagination/keyset-pagination.ts): Implemented cursor-based keyset pagination rather than offset pagination to maintain consistent query performance and prevent skipped/duplicate items during live list updates. 

Background Worker (api/src/worker.ts & jobs/): Decoupled asynchronous tasks (such as sending notifications and processing background maintenance jobs) from synchronous HTTP request/response cycles. 

Privacy & Erasure Engineering (consents/, crypto/, erasure/): Built dedicated endpoints and services to record user consent before processing sensitive request details and to anonymize/erase personal data upon valid erasure requests without breaking referential audit integrity. 

7.3 User Interface Walkthrough

![AccessLoop Landing Page](./assets/ui-landing-page.jpeg)
Figure 7.1: AccessLoop public landing page and entry point for beneficiaries, healthcare institutions, NGOs, and suppliers.

Chapter 8: Testing and Evaluation 

8.1 Testing Strategy 

AccessLoop employs a multi-layered testing strategy combining unit tests (.spec.ts co-located in api/src/) and end-to-end integration tests (api/test/*.e2e-spec.ts) executed against an isolated test database (api/test/create-test-db.ts): 

Test Suite / File 

Scope & Verification Focus 

api/test/auth.e2e-spec.ts 

User registration, login authentication, token validation, and unauthorized access (401/403) rejection. 

api/test/rls-context.e2e-spec.ts 

Database Row-Level Security isolation verifying cross-organization and cross-role data boundaries. 

api/test/workflow-database.e2e-spec.ts 

End-to-end persistence and state transitions across requests, devices, loans, and inspections. 

api/test/workflow-concurrency.e2e-spec.ts 

Parallel/concurrent allocation stress tests verifying that simultaneous requests cannot double-allocate the same device. 

api/test/audit-verification.e2e-spec.ts 

Verification that critical state mutations generate accurate, tamper-evident audit trail entries. 

keyset-pagination.spec.ts & bigint-json.interceptor.spec.ts 

Unit verification of cursor pagination boundary conditions and BigInt JSON serialization. 

8.2 Requirements Verification Summary 

All 19 Functional Requirements (FR-01–FR-19) and 13 Non-Functional Requirements (NFR-01–NFR-13) defined in SRS.md are cross-referenced to test cases and implementation tasks in docs/requirements-traceability.md. 

8.3 Evaluation Against Capstone Objectives 

Security & Isolation: Verified via auth.e2e-spec.ts and rls-context.e2e-spec.ts, confirming both API-layer guards and database-layer RLS policies block unauthorized access. 

Data Integrity Under Concurrency: Verified via workflow-concurrency.e2e-spec.ts, ensuring zero double-allocations during simultaneous loan approvals. 

Auditability & Privacy: Verified via audit-verification.e2e-spec.ts alongside consent and erasure modules. 

8.4 Test Execution & Compose Infrastructure Evidence

To validate the backend against containerized infrastructure, PostgreSQL services are orchestrated via Docker Compose (docker-compose.yml and infra/postgres with bootstrap.sh and DEPLOYMENT.md). Database schema migrations are applied with npx prisma migrate deploy against the Compose-managed PostgreSQL instance (accessloop on localhost:5433), followed by running the Jest test suite (npm test -- --runInBand) covering authentication, guards, consent enforcement, audit logging, device state transitions, idempotency, and serialization.

![API Test Suite Against Compose-Managed Services](./assets/api-compose-tests-passing.jpeg)
Figure 8.1: Execution of Prisma migrations and Jest test suites (npm test -- --runInBand) against the Docker Compose-managed PostgreSQL service.

Chapter 9: Results, Limitations and Challenges 

9.1 Key Results Achieved 

Delivered a modular, full-stack TypeScript codebase (api/ + client/) with clean separation of concerns and automated E2E verification. 

Implemented complete lifecycle support for assistive technology requests, organizational inventories, concurrency-safe loans, and technician inspections. 

Embedded privacy-by-design (consents, crypto, erasure) and database-level Row-Level Security (rls-context) directly into the core platform architecture. 

Produced comprehensive software engineering documentation (project-background-and-scope.md, SRS.md, requirements-traceability.md, and module guides). 

9.2 Limitations 

Offline / Low-Connectivity Operation: The current web client requires active internet connectivity to interact with the REST API; offline-first local caching for field technicians is not yet implemented. 

External Logistics & SMS Gateways: Delivery tracking relies on manual status updates rather than live courier APIs or automated SMS notifications for feature-phone beneficiaries. 

Automated Clinical Matching: Device-to-request matching is human-assisted by coordinators/healthcare referrers rather than automated via clinical recommendation models. 

9.3 Technical Challenges & How They Were Resolved 

Preventing Double-Allocation Race Conditions: Simultaneous coordinator approvals risked assigning one device to two requests. Resolution: Enforced transactional locking and state checks verified by workflow-concurrency.e2e-spec.ts. 

Multi-Role & Multi-Organization Data Isolation: Supporting six distinct user roles across multiple organizations risked accidental data leakage in complex queries. Resolution: Combined NestJS RBAC guards with PostgreSQL Row-Level Security (rls-context.e2e-spec.ts). 

JSON Serialization of 64-Bit Database IDs: JavaScript's JSON.stringify throws on native BigInt values returned by Prisma. Resolution: Built and unit-tested a global BigIntJsonInterceptor (bigint-json.interceptor.ts). 

Chapter 10: Conclusion and Recommendations 

10.1 Conclusion 

AccessLoop demonstrates how structured software engineering—combining modular backend design, database-level security, transactional workflow integrity, and accessible frontend interfaces—can address real-world coordination bottlenecks in assistive technology access. By uniting beneficiaries, healthcare institutions, NGOs, suppliers, and repair technicians around a shared, auditable device lifecycle, AccessLoop establishes a reliable foundation for circular assistive technology distribution. 

10.2 Recommendations for Future Work 

SMS & USSD Channel Integration: Add SMS/USSD notifications and status queries so beneficiaries without smartphones or continuous data access receive real-time request updates. 

Offline-First Progressive Web App (PWA): Enable repair technicians and field outreach workers to queue inspection logs offline and sync automatically when connectivity returns. 

Spare-Parts & Warranty Inventory Tracking: Extend the devices and inspections modules to track consumable spare parts (e.g., wheelchair tires, batteries, ear molds) and supplier warranty expirations. 

Analytics & Donor Impact Dashboards: Expand reporting (FR-19) with turnaround-time analytics, refurbishment cost savings, and regional demand heatmaps for NGOs and public health planners. 

Chapter 11: References and Appendices 

11.1 References 

World Health Organization (WHO) & United Nations Children's Fund (UNICEF). (2022). Global Report on Assistive Technology. Geneva: World Health Organization. 

World Wide Web Consortium (W3C). (2018). Web Content Accessibility Guidelines (WCAG) 2.1. W3C Recommendation. 

IEEE Computer Society. (2018). ISO/IEC/IEEE 29148:2018 — Systems and Software Engineering — Life Cycle Processes — Requirements Engineering. 

NestJS Documentation. (2026). NestJS Framework Architecture, Guards, and Interceptors. Retrieved from https://docs.nestjs.com 

Prisma Documentation. (2026). Prisma ORM Schema, Transactions, and PostgreSQL Integration. Retrieved from https://www.prisma.io/docs 

PostgreSQL Global Development Group. (2026). PostgreSQL Row Security Policies. Retrieved from https://www.postgresql.org/docs/current/ddl-rowsecurity.html 

11.2 Appendix A: Repository Documentation Index 

docs/project-background-and-scope.md — Project Background, Problem Context, Objectives, and Scope Boundaries (Task 1, Issue #31). 

api/docs/SRS.md / docs/SRS.md — Software Requirements Specification (FR-01–FR-19, NFR-01–NFR-13) (Task 2, Issue #27). 

docs/requirements-traceability.md — Requirements Traceability Matrix linking requirements to modules, tasks, and test cases (Task 3, Issue #28). 

api/docs/auth-module.md, api/docs/foundation.md, api/docs/step4-organisations-devices.md, api/docs/step5-workflow.md, api/docs/step6-audit-notifications.md — Backend technical implementation specifications. 

 