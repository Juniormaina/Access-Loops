# Access Loop
AccessLoop is an assistive-technology access network where hospitals, rehab centres and NGOs lend devices to people who need them, and a verified technician network is planned for repairs.

# Contribution Guidelines

- Use feature branches and pull requests.
- Run lint, tests, and builds before submitting.
- Never commit `.env` or secrets.
- Keep commits focused and descriptive.

# Member Contributions

## Sam Okello
- Built the NestJS backend core features including authentication, organisations, device inventory and categories, requests, loans, inspections, consent, and audit; added idempotent category seeding and Prisma setup documentation.
- Documented The Backend Architecture, db design and APIs

## Junior Maina
- Initial project commit and repository setup.
- Dashboard integration: beneficiary, organisation staff/admin, and platform admin dashboards wired to live API.
- Auth context, protected routes, API client with refresh handling.
- Client test stack: Vitest + RTL unit tests and Playwright E2E.
- Integration branch management and pull request reviews.
- Docker Compose v2 setup: explicit volume names for accessloop-pgdata and accessloop-redisdata; postgres on 127.0.0.1:5433, redis on 127.0.0.1:6379; bootstrap role accessloop_app (NOBYPASSRLS).
- Test verification: 349 API unit tests, 19 API e2e tests, 3 client unit tests, Playwright E2E, client production build; only PostgreSQL and Redis run via Compose, API and client tested locally.
- Documentation updates: DASHBOARD_INTEGRATION_AND_QA.md (Compose v2 verification, local vs Compose test distinction), README.md (setup, tests, demo users), .gitignore (Playwright report and test-results exclusions), api/package-lock.json (platform metadata churn restored to committed version).

## Brian Kiptoo
- Project background and scope: authored docs/project-background-and-scope.md covering problem statement, target stakeholders, system scope, and UN SDG alignment.
- Software Requirements Specification: documented functional requirements (FR-01 to FR-19), non-functional requirements (NFR-01 to NFR-13), role permissions, and system constraints in docs/SRS.md.
- Requirements Traceability Matrix: mapped all SRS requirements to system modules, team leads, GitHub issues, test verification methods, and implementation statuses in docs/requirements-traceability.md.
- Final capstone report: compiled docs/final-capstone-report.md covering project methodology, system architecture, implementation details, testing results, and outcomes.
- Presentation, demo script, and user guide: created docs/presentation-outline.md, aligned docs/demo-script.md with the recorded application walkthrough, and authored docs/user-guide.md for beneficiaries and organisational staff.


## Eze Chimzurum
- Frontend setup and layout: set up the React frontend application and responsive, accessible layout aligned with WCAG 2.1 AA guidelines.
- Authentication and onboarding pages: built the landing, login, and registration interfaces with form validation and role-aware flows.
- Beneficiary and institutional views: implemented the beneficiary dashboard, assistive device directory with search and filtering, device details view, request submission and status tracking flows, and institutional/repair interfaces.