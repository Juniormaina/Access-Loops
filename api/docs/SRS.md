# Software Requirements Specification (SRS): AccessLoop

## 1. System Introduction and Purpose

### 1.1 Purpose
This Software Requirements Specification (SRS) defines the functional, non-functional, interface, security, accessibility, and acceptance requirements for **AccessLoop — Assistive Technology Access Network**. It provides a shared baseline for developers, designers, testers, and project stakeholders, and serves as the reference point for verification and the Requirements Traceability Matrix (RTM).

### 1.2 Document Conventions
* Requirement identifiers follow the format `FR-XX` (Functional Requirements) and `NFR-XX` (Non-Functional Requirements).
* Priority levels are categorized as **High** (essential for core workflow/demo), **Medium** (important supporting capability), or **Low** (nice-to-have / post-MVP enhancement).

### 1.3 Intended Audience
* **Capstone Development Team:** Backend, frontend, database, and QA contributors implementing and testing AccessLoop.
* **Project Coordinators & Reviewers:** Advisors, evaluators, and team leads assessing completeness and alignment with scope.
* **Operational Stakeholders:** Representatives from beneficiary groups, healthcare institutions, NGOs, suppliers, and repair technicians validating real-world fit.

---

## 2. System Overview

### 2.1 Product Perspective
AccessLoop is a web-based coordination and management platform designed to connect individuals needing assistive technology (AT) with available devices, funding/donation pathways, institutional referrals, and maintenance/repair workflows. Rather than operating through fragmented spreadsheets or informal chats, AccessLoop centralizes request intake, resource/device availability, matching/allocation, repair status tracking, and auditable state transitions.

### 2.2 Core Capabilities Summary
* Role-based account management and authentication.
* Assistive technology request submission, triage, and status tracking.
* Device/resource inventory and availability management.
* Matching, reservation/allocation, and fulfillment workflows with conflict prevention.
* Repair/refurbishment logging and status updates.
* Administrative oversight and basic reporting/audit visibility.

---

## 3. User Roles and Their Responsibilities

* **Beneficiary (and Authorized Caregiver):**
  * Registers/logs in, maintains profile and accessibility/device need details, submits AT requests, views request status and fulfillment updates, and confirms receipt or feedback.
* **Healthcare Institution:**
  * Submits or supports clinical/functional need referrals (within non-diagnostic scope), verifies relevant functional/use-case details when authorized, and coordinates handoffs or follow-up notes.
* **NGO (Non-Governmental Organization):**
  * Manages program/grant/donation allocations, sponsors or co-funds requests, coordinates community outreach/distribution batches, and tracks program fulfillment status.
* **Supplier:**
  * Lists available new or refurbished assistive devices/equipment, updates stock/availability quantities, fulfills approved orders/allocations, and provides device specifications or warranty/manual details.
* **Repair Technician:**
  * Receives devices requiring inspection, refurbishment, or maintenance; logs diagnostic/repair notes; updates device condition and repair status; and returns ready devices to available/fulfillment pools.
* **System Administrator:**
  * Manages user accounts and role assignments, moderates listings/requests, resolves allocation/workflow exceptions, and oversees system configuration and audit logs.

---

## 4. Functional Requirements

### 4.1 Authentication & Role Management
* **FR-01 (High):** The system shall allow users to register an account with required profile fields and authenticate securely using credentials (e.g., email/password or session/token auth).
* **FR-02 (High):** The system shall enforce Role-Based Access Control (RBAC) so actions and endpoints are restricted according to the user's assigned role (`Beneficiary`, `Healthcare Institution`, `NGO`, `Supplier`, `Repair Technician`, `Administrator`).
* **FR-03 (Medium):** The system shall allow users to view and update their profile information, and allow Administrators to activate, deactivate, or assign roles to accounts.

### 4.2 Assistive Technology Requests & Referrals
* **FR-04 (High):** Beneficiaries (and authorized caregivers) shall be able to create an assistive technology request specifying device category, functional needs, urgency/notes, and delivery/pickup preferences.
* **FR-05 (High):** Authorized Healthcare Institutions and NGOs shall be able to submit or link referral/support notes to a request to assist review and matching.
* **FR-06 (High):** Users shall be able to view a list of their own requests (or relevant queue items for their role) and inspect detailed status history.
* **FR-07 (Medium):** Requesters shall be able to update pending details or cancel an unfulfilled request before final dispatch/completion.

### 4.3 Device & Resource Inventory Management
* **FR-08 (High):** Suppliers and authorized coordinators/NGOs shall be able to create, view, update, and archive assistive technology item/resource listings including device type, condition, quantity available, and location/hub.
* **FR-09 (High):** Users with search/browse access shall be able to search and filter available assistive devices/resources by category, condition, availability status, and location.
* **FR-10 (High):** The system shall track item quantities and availability states so unavailable or zero-quantity items cannot be double-allocated.

### 4.4 Matching, Allocation & Fulfillment Lifecycle
* **FR-11 (High):** Authorized coordinators/NGOs/Admins shall be able to match or allocate an available device/resource to an eligible request, transitioning request and item states consistently.
* **FR-12 (High):** The system shall validate state transitions (e.g., `Pending` -> `Under Review` -> `Matched/Allocated` -> `In Transit/Ready` -> `Fulfilled/Completed`, or `Cancelled`/`Rejected`) and reject invalid transitions.
* **FR-13 (High):** The system shall prevent concurrent or duplicate allocation of the same device unit to multiple active requests.
* **FR-14 (Medium):** The system shall record key workflow timestamps and actor/status changes to maintain an audit trail of requests, allocations, and handoffs.

### 4.5 Repair & Refurbishment Workflow
* **FR-15 (High):** Repair Technicians (and authorized coordinators/Admins) shall be able to view devices assigned for inspection, maintenance, or refurbishment.
* **FR-16 (High):** Repair Technicians shall be able to update repair status (e.g., `Received`, `Diagnosing`, `In Repair`, `Refurbished/Ready`, `Unrepairable/Retired`) and record technical/condition notes.
* **FR-17 (Medium):** When a device is marked `Refurbished/Ready` and passes check, the system shall allow returning it to available inventory or linking it to a waiting request.

### 4.6 Notifications & Reporting
* **FR-18 (Medium):** The system shall surface clear status updates/alerts to relevant stakeholders when a request changes state, a match is made, or a repair status is updated.
* **FR-19 (Low):** Administrators and NGOs shall be able to view summary counts/metrics (e.g., requests by status, available vs. allocated devices, and repairs in progress).

---

## 5. Non-Functional Requirements

* **NFR-01 — Usability (High):** Core workflows (submitting a request, listing a device, allocating an item, updating repair status) shall be intuitive, clearly labeled, and completable with minimal steps and clear validation feedback.
* **NFR-02 — Performance (High):** Standard read/list/filter queries and form submissions shall respond promptly under typical capstone/demo load (target `< 2 seconds` on local/staging environments).
* **NFR-03 — Reliability & Data Integrity (High):** Database transactions and status/inventory updates shall maintain consistency so partial updates or race conditions do not corrupt request or inventory counts.
* **NFR-04 — Maintainability & Modularity (High):** Codebase modules (auth, users, requests, inventory, allocations, repairs) shall be cleanly separated, typed/validated, and documented for team maintenance.
* **NFR-05 — Availability & Portability (Medium):** The application shall run reliably in standard development/deployment environments (e.g., Linux/Node/web stack) with clear setup instructions.
* **NFR-06 — Scalability (Medium):** Database schemas and API endpoints shall support pagination/filtering and growth in users, requests, and listings without major redesign.

---

## 6. System Constraints and Assumptions

### 6.1 Constraints
* **Academic Capstone Scope & Timeline:** Deliverables must be completed within the capstone schedule and aligned with the approved scope (excluding clinical diagnostics, payment gateways/escrow, and full enterprise ERP integrations).
* **Technology Stack:** Implementation must conform to the repository's chosen stack, conventions, and deployment setup.
* **Data Privacy:** Sensitive personal or health/accessibility details must be handled carefully and limited to authorized roles.

### 6.2 Assumptions
* Users have access to a modern web browser and internet connection to interact with the platform.
* Healthcare institutions provide non-diagnostic functional/access support information rather than formal medical prescriptions.
* Physical device inspection, refurbishment, and last-mile delivery occur in the real world and are tracked—not physically executed—by the software.
* Initial seed/test data will be available for demonstrations and automated/manual testing.

---

## 7. External Interface Requirements

### 7.1 User Interfaces
* Responsive web interface supporting desktop and mobile/tablet viewports with clean navigation, readable typography, clear status badges, and accessible forms.

### 7.2 Backend / API Interfaces (Where Applicable)
* RESTful (or structured service) JSON endpoints with consistent HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`) and structured error messages.

### 7.3 Database / Storage Interfaces
* Relational or structured persistent datastore supporting users, roles, requests, referrals/notes, inventory items, allocations, and repair records.

### 7.4 Third-Party / External Services
* Optional external integrations (such as email/notification services or authentication providers) should be cleanly decoupled behind configuration/environment variables so core workflows remain testable offline or in local environments.

---

## 8. Security and Accessibility Requirements

### 8.1 Security Requirements
* **NFR-07 — Authentication & Password Protection (High):** Passwords (if local auth is used) shall be hashed using a strong cryptographic hashing algorithm (e.g., bcrypt/argon2), and protected routes shall require valid authentication.
* **NFR-08 — Authorization & Least Privilege (High):** Every protected action shall verify both authentication and role/ownership permissions on the server side—never relying solely on frontend UI hiding.
* **NFR-09 — Input Validation & Injection Protection (High):** All user inputs shall be validated and sanitized against malformed payloads, SQL/NoSQL injection, and XSS.
* **NFR-10 — Secrets & Configuration Hygiene (High):** API keys, database credentials, and signing secrets shall be stored in environment variables (`.env`) and excluded from version control.

### 8.2 Accessibility Requirements
* **NFR-11 — WCAG & Inclusive Design Alignment (High):** The web UI shall follow core WCAG 2.1 AA principles where feasible, including semantic HTML, sufficient color contrast, visible keyboard focus indicators, and clear labels/instructions.
* **NFR-12 — Screen Reader & Keyboard Navigation (High):** Interactive elements (buttons, links, modals, form fields, tables) shall be keyboard-navigable and include appropriate `aria-*` attributes or alt text for meaningful visuals/icons.
* **NFR-13 — Error Clarity & Reduced Cognitive Load (Medium):** Form validation errors and status messages shall be clear, non-ambiguous, and placed near the relevant controls rather than relying solely on color.

---

## 9. Acceptance Criteria for Major Features

* **Feature 1 — Authentication & Role-Based Access (`FR-01`–`FR-03`, `NFR-07`–`NFR-08`):**
  * Given a registered user with valid credentials, when they log in, they receive access to their role-appropriate view/session; given an unauthenticated user or a user lacking permissions, when they request a restricted resource/endpoint, the system denies access (`401`/`403`).
* **Feature 2 — AT Request & Referral Submission (`FR-04`–`FR-07`):**
  * Given a logged-in Beneficiary, when they submit a valid AT request with required fields, a new request is persisted with an initial valid status and visible in their request list; missing required fields return clear validation errors.
* **Feature 3 — Inventory & Search/Filtering (`FR-08`–`FR-10`):**
  * Given a Supplier adds an assistive device listing with quantity `> 0`, when a user filters by category/availability, the item appears accurately; when quantity reaches `0`, it is marked unavailable for new allocation.
* **Feature 4 — Matching & Allocation Integrity (`FR-11`–`FR-14`, `NFR-03`):**
  * Given an open request and an available device, when an authorized coordinator allocates the device, both the request status and device availability update consistently; attempting to allocate an already-allocated/unavailable device or perform an invalid status jump is rejected.
* **Feature 5 — Repair & Refurbishment Tracking (`FR-15`–`FR-17`):**
  * Given a device is sent for repair, when a Repair Technician logs diagnostic/repair updates and marks it ready, the repair history is saved and the item's availability state reflects its updated status.
* **Feature 6 — Accessibility & Core Usability (`NFR-01`, `NFR-11`–`NFR-13`):**
  * Core forms and navigation can be traversed via keyboard with visible focus, form inputs have associated labels, and error messages clearly explain how to fix invalid entries.