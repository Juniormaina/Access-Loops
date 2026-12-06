# AccessLoop — User Guide

## 1. Introduction
Welcome to **AccessLoop**, the Assistive Technology Access Network. AccessLoop enables persons with disabilities (Beneficiaries) to discover, borrow, or rent verified assistive devices, while empowering Healthcare Institutions, NGOs, Suppliers, Repair Technicians, and Administrators to manage inventory, approvals, inspections, and maintenance safely.

---

## 2. Accessing the Application

### 2.1 Supported Environments
* **Web Browsers:** Latest versions of Google Chrome, Mozilla Firefox, Microsoft Edge, or Safari (desktop and mobile viewports).
* **Local / Development Access:**
  1. Ensure the PostgreSQL database and backend API (`api/`) are running on `http://localhost:3000`.
  2. Start the frontend web application (`client/`) and open **`http://localhost:5173`** in your browser.

![AccessLoop Landing Page](./assets/ui-landing-page.jpeg)
*Figure 1: AccessLoop public landing page providing navigation to device discovery, registration, and sign-in.*

---

## 3. Registration and Login

### 3.1 Creating a New Account
1. From the AccessLoop landing page, click **Get Started** or **Register**.
2. Fill in your required account details:
   * **Full Name**
   * **Email Address**
   * **Password** (must meet minimum security strength requirements)
   * **Account Role** (e.g., *Beneficiary*, *Healthcare Institution*, *NGO / Coordinator*, *Supplier*, or *Repair Technician*)
3. Review the privacy and consent notice and click **Create Account**.
   * *Tip:* If any required field is missing or formatted incorrectly, clear inline validation feedback appears directly beneath the input field.

### 3.2 Signing In
1. Click **Log In** on the top navigation bar.
2. Enter your registered **Email Address** and **Password**, then click **Sign In**.
3. Upon successful authentication, you are redirected to your role-specific dashboard.

---

## 4. Beneficiary Guide: Browsing Devices & Managing Requests

### 4.1 Browsing and Filtering Assistive Devices
1. Log in as a **Beneficiary** to open the **Beneficiary Dashboard**.
2. Navigate to the **Device Directory / Catalog**.
3. Use the search bar and filter controls to narrow down assistive devices by:
   * **Category** (e.g., Mobility Aids, Visual Aids, Hearing Aids, Daily Living Aids)
   * **Condition** (e.g., New, Good, Refurbished)
   * **Availability Status** (`AVAILABLE` items are ready for request)
   * **Location / Provider Hub**
4. Click any device card to open its **Device Details** view, where you can inspect specifications, condition notes, stock availability, and the providing organization.

### 4.2 Submitting an Assistive Technology Request
1. On an available device's details page (or via **New Request** on your dashboard), click **Request Device**.
2. Complete the request form:
   * Confirm the **Device / Category** needed.
   * Specify **Delivery or Pickup Preference**.
   * Add any relevant **Accessibility or Support Notes**.
3. Click **Submit Request**. Your request is saved with an initial status of `PENDING`.

### 4.3 Tracking Request Status & Lifecycle Actions
1. Open **My Requests** from the Beneficiary Dashboard to view all submitted requests and their current status badges:
   * **`PENDING`:** Submitted and awaiting review by an authorized coordinator or provider organization.
   * **`APPROVED`:** Verified and cleared for device allocation.
   * **`ALLOCATED` / `ON_LOAN`:** A specific device unit has been assigned or handed over to you.
   * **`COMPLETED` / `RETURNED`:** The loan/rental cycle has concluded cleanly.
   * **`CANCELLED` / `REJECTED`:** Request was withdrawn prior to dispatch or declined with a reason note.
2. While a request is still **`PENDING`**, you can edit your request notes/preferences or cancel the request prior to allocation.

---

## 5. Institutional, Supplier & Administrative Workflows

### 5.1 Managing Assistive Device Inventory (Suppliers & Coordinators)
1. Sign in with a **Supplier**, **NGO**, or **Institutional Coordinator** account.
2. Open **Inventory Management** to add new assistive device listings with category, condition, quantity, and hub location.
3. Update stock quantities or archive retired devices so unavailable items are automatically excluded from active beneficiary allocations.

### 5.2 Reviewing & Allocating Requests (Healthcare Institutions, NGOs & Admins)
1. Open the **Requests Queue** to view incoming beneficiary requests within your organization's scope.
2. Authorized healthcare institutions and NGOs can attach non-diagnostic **Referral / Support Notes** to verify beneficiary need.
3. Select an eligible `PENDING` request, verify available stock, and click **Approve & Allocate** to link an available device unit.
   * AccessLoop enforces transactional locking so the same physical device cannot be double-allocated to two requests simultaneously.

### 5.3 Inspection, Maintenance & Refurbishment (Repair Technicians)
1. Sign in with a **Repair Technician** account and open the **Repair Queue**.
2. View devices flagged for pre-loan safety inspection or post-return maintenance (`MAINTENANCE` state).
3. Log diagnostic findings, repair notes, and updated condition status.
4. Once repairs are verified complete, mark the device **`AVAILABLE` (Refurbished/Ready)** so it returns to the active catalog.

### 5.4 Administrative Governance & Auditability
* **User & Role Management:** Administrators can review user accounts, assign or update roles, and activate or deactivate accounts.
* **Audit Logs & Privacy:** Every state change, allocation, consent update, and data erasure request is recorded with actor and timestamp metadata, while PostgreSQL Row-Level Security (`RLS`) enforces strict multi-tenant data isolation.

---

## 6. Accessibility & Troubleshooting Tips
* **Keyboard Navigation:** All forms, menus, modals, and buttons support standard `Tab`, `Shift + Tab`, `Enter`, and `Esc` keyboard navigation with visible focus indicators.
* **Screen Readers:** Interactive controls include semantic HTML landmarks and descriptive `aria-*` labels.
* **Common Sign-In or Loading Issues:**
  * *Invalid Credentials:* Double-check your email address and password, or register a new account if testing in a freshly seeded environment.
  * *Empty Device Catalog:* Ensure the backend database migrations and seed script (`npx prisma migrate deploy && npx prisma db seed`) have been executed.