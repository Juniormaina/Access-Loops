# AccessLoop — Demonstration Script & Video Companion

**Video Duration:** `01:31`  
**Format:** Pre-recorded full-stack walkthrough (with live Q&A fallback)  
**Stack Highlighted:** React + NestJS, PostgreSQL + Row-Level Security (RLS), Argon2 + JWT, 349 API tests (+ E2E and Playwright coverage)

---

## `[00:00 – 00:09]` Segment 1: Opening Hook & Value Proposition
* **On-Screen Visual:** Dark navy title card displaying **AccessLoop** — *"Devices that sit idle. People who need them."* and *"Closing the assistive technology gap across Africa, one loan at a time."*
* **Narration / Purpose:** Introduces the assistive technology gap across Africa (wheelchairs, hearing aids, walking frames) versus usable devices sitting idle, and frames AccessLoop as the bridge connecting them.

---

## `[00:10 – 00:21]` Segment 2: Public Landing Page & Platform Overview
* **On-Screen Visual:** AccessLoop landing page (*"Breaking barriers to assistive technology"*, *"About AccessLoop"*, and *"How AccessLoop works"*).
* **Narration / Purpose:** Explains how AccessLoop operates as an assistive technology access network enabling rehabilitation centers and NGOs to lend devices to people who need them while tracking every step.

---

## `[00:22 – 00:26]` Segment 3: Beneficiary Sign-In & Dashboard
* **On-Screen Visual:** Login form (`beneficiary@accessloop.local`) transitioning into the **Beneficiary Dashboard** (*"Welcome back, Amina"*, profile: **Amina Wanjiru**), showing quick actions to **Find assistive devices** and **Track your requests**.
* **Narration / Purpose:** Shows secure sign-in and the simplified beneficiary workspace for discovering devices and monitoring request progress.

---

## `[00:27 – 00:37]` Segment 4: Browsing, Searching & Filtering the Device Catalog
* **On-Screen Visual:** **Browse devices** view (*"Find the support you need"*), demonstrating search input (`whe...`), **Category** and **Minimum condition** filters, and cards such as **Folding wheelchair (adult)**, **Rollator walker with seat**, and **Behind-the-ear hearing aid**.
* **Narration / Purpose:** Demonstrates how beneficiaries search by name and filter by category and minimum condition grade so only safe, suitable devices are surfaced.

---

## `[00:38 – 00:52]` Segment 5: Device Details, Request Submission, Consent & Idempotency
* **On-Screen Visual:** Detail page for **Folding wheelchair (adult)** (Condition: *Excellent*, Providing organisation: *Nairobi Rehabilitation Centre*), filling out **Start date**, **Due date**, and **Justification** (*"I use a wheelchair after surgery and need one wh..."*), and submitting to see *"Request submitted."*
* **Narration / Purpose:** Shows reviewing device condition and provider details, selecting a loan period and need, granting consent for health data processing, and using a unique idempotency key so double-clicks cannot create duplicate requests.

---

## `[00:53 – 01:08]` Segment 6: Organisation Dashboard & Request Approval Queue
* **On-Screen Visual:** **Organisation dashboard** for **Daniel Otieno** (`orgadmin@accessloop.local`, *Nairobi Rehabilitation Centre*) displaying summary metrics (**8** devices in inventory, **3** requests awaiting decision, **3** active loans, **1** overdue loan), navigating to **Requests to decide**, entering a decision reason for **Device NRC-0001 - Folding wheelchair** (*"Device is available and the need is confirmed. Approved for pickup."*), clicking **Approve** and **Record decision**, and seeing the badge update to **Approved**.
* **Narration / Purpose:** Demonstrates organisational visibility across inventory, pending requests, active loans, and overdue items, followed by reviewing and approving/rejecting requests with a written reason recorded for accountability.

---

## `[01:09 – 01:19]` Segment 7: Tamper-Evident Platform Audit Log & Hash Chain Verification
* **On-Screen Visual:** **Platform Audit Logs** table (`Showing 24 entries`, chain sequences `128` down to `122`, actions including `auth.login`, `org.verify`, `device.create`, `inspection.create`, `request.create`, `request.approve`, `loan.handover`, and `loan.return`), opening **Verify Chain** (Chain Key: `platform`, From Sequence: `1000`, Limit: `100`), and viewing the confirmation modal (*"Valid: Chain verified successfully. Checked: 128, First Broken Seq: None"*).
* **Narration / Purpose:** Shows platform-level oversight where every action is written to a tamper-evident audit log and verified with one click via the hash chain to prove no record was altered.

---

## `[01:20 – 01:31]` Segment 8: Architecture Summary & Closing Card
* **On-Screen Visual:** Closing slide (*"AccessLoop — The right device, to the right person."*) highlighting **React + NestJS**, **PostgreSQL + RLS**, **Argon2 + JWT**, **349 API tests** (+ E2E and Playwright coverage), and repository link `github.com/Juniormaina/Access-Loops`.
* **Narration / Purpose:** Summarizes the technical foundation—React and NestJS, row-level security, Argon2 hashing, and automated tests—and closes on AccessLoop's mission.