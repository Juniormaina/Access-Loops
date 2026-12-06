# Requirements Traceability Matrix (RTM): AccessLoop

## 1. Purpose and Scope
This Requirements Traceability Matrix (RTM) connects each requirement documented in the AccessLoop Software Requirements Specification (`SRS.md`, tracked in `#27` / `#17`) to its corresponding system feature or module, responsible team member, GitHub Project task, verification or test method, and current implementation status.

## 2. Traceability Conventions
- **Requirement IDs:** `FR-01` through `FR-19` (Functional Requirements) and `NFR-01` through `NFR-13` (Non-Functional Requirements), aligned with `SRS.md` (`#27`).
- **Requirement Type:** `Functional` or `Non-Functional`.
- **Implementation Status:** Reflects current repository progress across `In Progress`, `In Review`, and `Verified/Done` based on closed and open GitHub issues (`#2`–`#31`).
- **Team Roles:**
  - **Frontend Lead:** Eze Chimzurum
  - **Backend Lead:** Sam Okello
  - **Integration & QA Lead:** Junior Antony Maina
  - **Documentation Lead:** Brian Kiptoo

---

## 3. Requirements Traceability Matrix

| Req ID | Requirement Description | Type | System Feature / Module | Responsible Team Member | GitHub Project Task | Test Case / Verification Method | Implementation Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `FR-01` | Allow users to register an account with required profile fields and authenticate securely | Functional | Authentication & Account Management | Sam Okello / Eze Chimzurum | `#3`, `#8` | Auth integration test: valid registration and login succeed; invalid credentials fail | Verified/Done |
| `FR-02` | Enforce Role-Based Access Control (RBAC) across Beneficiary, Healthcare Institution, NGO, Supplier, Repair Technician, and Administrator roles | Functional | Auth & RBAC Guards / Middleware | Sam Okello | `#3` | RBAC test suite: permitted actions succeed per role; unauthorized access returns `401`/`403` | Verified/Done |
| `FR-03` | Allow users to view/update profile details and Administrators to activate, deactivate, or assign roles | Functional | User & Admin Management | Sam Okello / Eze Chimzurum | `#3`, `#11` | Profile & admin test: profile changes persist; deactivated accounts cannot access protected routes | In Progress |
| `FR-04` | Enable Beneficiaries (and authorized caregivers) to submit AT requests with device category, needs, notes, and delivery/pickup preferences | Functional | AT Requests Module | Eze Chimzurum / Sam Okello | `#5`, `#10` | Request creation test: valid request persists with initial status; missing fields return validation errors | In Progress |
| `FR-05` | Enable authorized Healthcare Institutions and NGOs to submit or link non-diagnostic referral/support notes to requests | Functional | Referrals & Request Notes | Sam Okello / Eze Chimzurum | `#5`, `#11` | Referral workflow test: authorized referral links to request; unauthorized roles are denied | In Progress |
| `FR-06` | Allow users to view scoped request lists and inspect detailed status history | Functional | Requests Queue & History View | Eze Chimzurum / Sam Okello | `#5`, `#10`, `#11` | Queue & history test: list scopes to user/role and renders full status timeline | In Progress |
| `FR-07` | Allow requesters to update pending request details or cancel unfulfilled requests prior to final dispatch/completion | Functional | Request Lifecycle Actions | Sam Okello / Eze Chimzurum | `#5`, `#10` | Lifecycle test: pending request updates/cancels cleanly; locked states reject edits | In Progress |
| `FR-08` | Enable Suppliers and authorized coordinators/NGOs to create, view, update, and archive AT device/resource listings | Functional | Inventory Management | Sam Okello / Eze Chimzurum | `#4`, `#9`, `#11`, `#26` | Inventory CRUD test: listing saves category, condition, quantity, and hub; archived items leave active pool | Verified/Done |
| `FR-09` | Support searching and filtering available AT listings by category, condition, availability status, and location | Functional | Inventory Search & Filtering | Eze Chimzurum / Sam Okello | `#4`, `#9`, `#26` | Filter test: category, condition, status, and location filters return matching items | Verified/Done |
| `FR-10` | Track item quantities and availability states to prevent allocating unavailable or zero-quantity items | Functional | Inventory Availability Logic | Sam Okello | `#4`, `#5`, `#26` | Quantity boundary test: zero stock marks item unavailable and blocks new allocations | Verified/Done |
| `FR-11` | Enable authorized coordinators/NGOs/Admins to match or allocate available devices/resources to eligible requests | Functional | Matching & Allocation Service | Sam Okello / Eze Chimzurum | `#5`, `#11`, `#15` | Allocation test: matching links request and device and updates both states consistently | Verified/Done |
| `FR-12` | Validate workflow state transitions and reject invalid status jumps | Functional | Workflow State Machine | Sam Okello | `#5`, `#15` | State transition test: valid transitions succeed; invalid jumps are rejected | Verified/Done |
| `FR-13` | Prevent concurrent or duplicate allocation of the same device unit across active requests | Functional | Allocation Concurrency / Locking | Sam Okello / Junior Antony Maina | `#2`, `#5`, `#15` | Concurrency test: simultaneous allocations on one item succeed at most once | Verified/Done |
| `FR-14` | Record workflow timestamps and actor/status changes for auditability | Functional | Audit Trail / Activity Log | Sam Okello | `#2`, `#5`, `#15` | Audit log test: status and allocation updates record actor, timestamp, and state change | Verified/Done |
| `FR-15` | Enable Repair Technicians and authorized staff to view devices assigned for inspection, maintenance, or refurbishment | Functional | Repair Queue | Eze Chimzurum / Sam Okello | `#13`, `#14` | Repair queue test: technician views assigned devices and repair context | In Progress |
| `FR-16` | Enable Repair Technicians to update repair status and log technical/condition notes | Functional | Repair Status & Diagnostics | Sam Okello / Eze Chimzurum | `#13`, `#14` | Repair update test: status changes and diagnostic notes persist accurately | In Progress |
| `FR-17` | Allow `Refurbished/Ready` devices to return to available inventory or link to a waiting request | Functional | Refurbishment-to-Inventory Flow | Sam Okello | `#13`, `#15` | End-to-end repair test: completed repair updates device availability for allocation | Verified/Done |
| `FR-18` | Surface status updates/alerts to relevant stakeholders on request, match, or repair changes | Functional | Notifications / Status Alerts | Eze Chimzurum / Sam Okello | `#5`, `#10`, `#11` | Notification test: state changes surface clear updates to relevant stakeholders | In Progress |
| `FR-19` | Allow Administrators and NGOs to view summary counts/metrics across requests, inventory, and repairs | Functional | Summary / Reporting View | Eze Chimzurum / Sam Okello | `#9`, `#11` | Reporting test: summary counts match underlying request, inventory, and repair records | In Progress |
| `NFR-01` | Provide intuitive core workflows with clear labels and validation feedback | Non-Functional | Frontend UX & Forms | Eze Chimzurum / Junior Antony Maina | `#7`, `#8`, `#9`, `#12` | Usability walkthrough: core tasks complete smoothly with clear form feedback | Verified/Done |
| `NFR-02` | Deliver prompt responses (`< 2s` target on local/staging) for standard reads and form submissions | Non-Functional | API & Database Queries | Junior Antony Maina / Sam Okello | `#2`, `#4`, `#15` | Latency check: verify response times across list, filter, and submission endpoints | Verified/Done |
| `NFR-03` | Maintain transactional consistency across status and inventory updates without partial writes | Non-Functional | Database Transactions | Sam Okello / Junior Antony Maina | `#2`, `#5`, `#15` | Rollback test: simulated failure mid-operation leaves request and inventory consistent | Verified/Done |
| `NFR-04` | Maintain clean modular code structure, typing/validation, and team documentation | Non-Functional | Backend & Frontend Architecture | Sam Okello / Eze Chimzurum / Brian Kiptoo | `#2`, `#6`, `#7`, `#18`, `#27`, `#28`, `#29`, `#31` | Code quality check: build, typecheck, lint, and unit tests pass cleanly | In Review |
| `NFR-05` | Run reliably across standard development/deployment environments with clear setup steps | Non-Functional | Environment & Setup Config | Junior Antony Maina / Sam Okello | `#2`, `#16`, `#18` | Clean-setup check: verify setup instructions run cleanly in a fresh environment | In Progress |
| `NFR-06` | Support pagination/filtering and record growth without major architectural redesign | Non-Functional | Query Pagination & Schema | Sam Okello | `#2`, `#4`, `#6` | Pagination test: verify list endpoints support pagination and filter parameters | Verified/Done |
| `NFR-07` | Hash passwords with a strong algorithm and enforce authentication on protected routes | Non-Functional | Security — Auth | Sam Okello | `#3`, `#15` | Auth security test: passwords are hashed; unauthenticated calls return `401` | Verified/Done |
| `NFR-08` | Enforce server-side authorization and ownership checks on all protected actions | Non-Functional | Security — Authorization | Sam Okello | `#3`, `#5`, `#15` | Authorization test: unauthorized/non-owner requests return `403` | Verified/Done |
| `NFR-09` | Validate and sanitize inputs against malformed payloads, injection, and XSS | Non-Functional | Security — Input Validation | Sam Okello / Eze Chimzurum | `#3`, `#4`, `#5`, `#8` | Input validation test: invalid payloads and injection/XSS strings are rejected or safely handled | Verified/Done |
| `NFR-10` | Store secrets in environment variables (`.env`) and exclude sensitive files from Git | Non-Functional | Security — Secrets Hygiene | Junior Antony Maina / Sam Okello | `#2`, `#16` | Config check: confirm `.env` is ignored by Git and `.env.example` contains no secrets | Verified/Done |
| `NFR-11` | Align UI with WCAG 2.1 AA principles (semantic HTML, contrast, focus indicators, clear labels) | Non-Functional | Accessibility — UI Design | Eze Chimzurum / Junior Antony Maina | `#7`, `#8`, `#9` | Accessibility check: verify contrast, semantic landmarks, focus rings, and labels | Verified/Done |
| `NFR-12` | Support keyboard navigation, screen-reader attributes (`aria-*`), and meaningful alt text | Non-Functional | Accessibility — Assistive Access | Eze Chimzurum / Junior Antony Maina | `#7`, `#8`, `#9` | Keyboard & screen-reader test: verify Tab/Enter/Esc flow, ARIA attributes, and alt text | Verified/Done |
| `NFR-13` | Display clear, non-ambiguous validation and status messages near relevant controls | Non-Functional | Accessibility — Error Feedback | Eze Chimzurum | `#7`, `#8`, `#10` | Error clarity test: confirm field validation errors are clear and placed near inputs | In Progress |

---

## 4. Team Review & Sign-Off
- **Frontend Lead:** Reviewed UI/module mappings, accessibility items, and status — **Eze Chimzurum**
- **Backend Lead:** Reviewed API/service modules, RBAC, state transitions, and security items — **Sam Okello**
- **Integration & QA Lead:** Reviewed test cases, verification methods, and current progress — **Junior Antony Maina**
- **Documentation Lead:** Compiled RTM mappings, SRS traceability, and project documentation — **Brian Kiptoo**