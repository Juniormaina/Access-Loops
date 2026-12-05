# Capstone Submission & Project Requirements

> Compiled from the capstone brief and submission instructions shared by the team lead.

## 1. Team & Collaboration Rules
* **Team size & roles:** 3–4 learners per team, ideally combining frontend-leaning and backend-leaning strengths across Weeks 1–5. Assign roles: Team Lead / PM, Backend Lead, Frontend Lead, and QA & Deployment Lead (roles can rotate or overlap in a 3-person team).
* **Shared repository:** All team members must be added as collaborators on a shared GitHub repository.
* **Branching & PR workflow:** Work on feature branches and open pull requests (PRs) into `main`, requiring at least one teammate review before merging.

## 2. Project Brief & Alignment
* **Alignment:** Build a cohesive, visually polished application aligned with one or more of the **17 UN Sustainable Development Goals (SDGs)**, showcasing skills learned across the course.
* **Scope & flexibility:** Unlike Weeks 1–5, there is no single fixed reference solution—teams choose an advanced feature and integrate their strongest work.
* **Deployment parity:** The live deployed application (`api/` and `client/`) must match the submitted GitHub repository.

## 3. Required Repository Files & Contents
* **`README.md`:** Features list, tech stack, setup instructions, screenshots, and live deployed URLs.
* **`DEPLOYMENT.md`:** Deployment steps taken and issues resolved for both `api/` and `client/`.
* **Tests (`api/test/*.e2e-spec.ts` and `api/src/**/*.spec.ts`):** Meaningful unit tests (e.g., services with mocked Prisma) and end-to-end (`e2e`) tests covering the riskiest logic.
* **`CONTRIBUTIONS.md`:** One entry per team member clearly describing what they personally built.

## 4. Final Deliverables (via Google Doc Link)
Submit a Google Doc link containing:
* Shared GitHub repository URL with clear, multi-contributor commit and PR/review history.
* Live deployed frontend and backend URLs (both publicly reachable and matching the repo).
* Test suite with unit and e2e coverage of critical/risky logic.
* Complete `README.md` (features, tech stack, setup instructions, screenshots).
* Plan/link for a **5–7 minute demo walkthrough** (live or recorded) covering the project and advanced feature, followed by Q&A.
* Individual contribution log (`CONTRIBUTIONS.md` / per-member log) from every teammate.

## 5. Grading Rubric Weights
* **Presentation & Documentation (50%):** Clear demo, complete README, and honest contribution logs.
* **Core Functionality (25%):** Clear, reliable functionality across the application.
* **UI/UX Design (10%):** Consistent, polished, and responsive interface across pages.
* **Code Quality & Git Collaboration (5%):** Clean, organized TypeScript, meaningful multi-contributor commits, and PRs/code reviews.
* **Testing & Deployment (5%):** Meaningful unit/e2e tests for risky logic and a live, stable production deployment.
* **Advanced Feature (5%):** Chosen stretch/advanced feature implemented and integrated end-to-end.

## 6. Target Weekly Schedule
* **Day 1:** Kickoff & integration start (form teams, assign roles, set up shared repo/board, pick advanced feature, begin merging strongest work).
* **Day 2:** Integration sprint (finish merging backend/frontend; standardize on one auth flow, one reading list implementation, and one API contract).
* **Day 3:** Feature sprint (build the chosen advanced feature end-to-end across API and UI).
* **Day 4:** Testing (unit tests for services with mocked Prisma + e2e tests for critical flows).
* **Day 5:** Deployment & QA (deploy backend and frontend to production; run full regression pass across user flows).
* **Day 6:** Polish & docs (finish README, capture screenshots, complete contribution logs, rehearse demo).
* **Demo Day:** 5–7 minute walkthrough + Q&A.
