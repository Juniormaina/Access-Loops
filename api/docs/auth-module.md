# Step 3 — Authentication and authorization

## Preflight

- Blocking questions: none; the Step 1 schema and Step 2 foundation are treated as authoritative.
- UNVERIFIED: production Redis rate-limit policy and the exact Supabase pooler settings still need deployment verification.
- No migration was required. Auth fields and `auth_lookup_user_id(text)` already exist in the supplied SQL migration.
- OWASP ASVS 5.0.0 is the security verification baseline for this step.

## Authentication decisions

- Registration returns `201` with an access token and refresh cookie. Duplicate email returns `409`; this account-enumeration risk is accepted for Phase 1 and reduced with per-IP throttling. A generic `202` would require an unverified account state and a migration.
- Email is trimmed and lowercased. Registration requires the current `TERMS_POLICY_VERSION` and `PRIVACY_POLICY_VERSION` values.
- Passwords are 12–128 characters as required by the project contract. The 128-character ceiling bounds input and hashing work; Argon2 concurrency is separately limited. The chosen minimum is below NIST SP 800-63B-4's 15-character single-factor recommendation and is an accepted project-contract deviation for this step. NIST recommends allowing at least 64 characters.
- Argon2id defaults: 19,456 KiB memory, two iterations, one lane, 32-byte output. These are OWASP's minimum Argon2id parameters. At most four hashes/verifications run at once and at most 16 wait; overflow fails closed with `503`.
- Unknown email does a dummy Argon2id verify. Login errors for unknown, wrong, locked, suspended, and deleted accounts use the same `401` message. Known-user failed counters and audit events commit before the service throws the HTTP error.
- Lockout schedule: attempts 1–4 have no timed lock; attempt 5 locks for 1 minute; attempt 8 for 5 minutes; attempt 10 for 30 minutes; attempt 12 and later for 2 hours. The failed counter is serialized by locking the credential row.
- Access tokens use HS256 with a configured 32-byte key, issuer, audience, `exp` (maximum 15 minutes), `jti`, and only `sub`, `activeOrgId`, `sid` as application claims. `kid` selects a configured current or previous verification key. Verification pins HS256 and validates issuer, audience, expiration, age, and claim allow-list per RFC 8725.
- Refresh tokens contain `<user UUID>.<family UUID>.<256-bit random secret>`. The UUID fields let the service establish user RLS context before hash lookup. Only SHA-256 of the entire opaque token is stored. Rotation locks the token row. A three-second race grace rejects a concurrent old-token replay but preserves the newly rotated token; confirmed reuse after the grace period revokes the entire family and emits an audit event. This avoids storing a recoverable refresh token while allowing the first response in a concurrent refresh to succeed.
- The refresh token is `HttpOnly; Secure; SameSite=Strict`, with path `/api/v1/auth` because the app has the global `/api/v1` prefix. The access token is returned in the JSON body for SPA memory storage. Refresh and cookie logout require an exact configured `Origin` and `X-AccessLoop-CSRF: 1`. SameSite plus a non-simple header and exact Origin check protect same-site deployments. A cross-site frontend would require a different cookie and CSRF design.
- Logout revokes its family; logout-all and password change revoke all user refresh tokens. The JWT guard checks that the family still has an unexpired live refresh token, so logout/password changes invalidate access tokens immediately.
- The authorization guard reloads user status, deleted state, active-organisation membership, and live session on every request. No authorization cache is used. The platform role is never trusted from token claims.
- Password reset always returns `202` from the forgot endpoint and creates no token. Reset returns `404` while `PASSWORD_RESET_ENABLED=false`; setting it true returns `501` until a token issuer and verifier are implemented.
- MFA has an interface and response field (`mfaRequired: false`) only. Before enabling MFA, implement TOTP/WebAuthn enrollment and recovery, require step-up at login for ORG_ADMIN and ADMIN, and test recovery/audit paths.

## Permission matrix

`P` means the endpoint is intentionally public. `✓` means role permission; `—` means denied. Domain routes are planned for later steps and must carry the named permission decorator when implemented. Anonymous callers may access only the listed public auth endpoints.

| Role | Register | Login | Refresh | Logout | Logout all | Switch org | Password change | Forgot | Reset | Me | Org create | Org update | Org verify | Member read | Member manage | Device discover | Device create | Device update | Device retire | Request create | Request read own | Request read org | Request decide | Loan handover | Loan return | Loan cancel | Inspection create | Audit read | Consent manage | User suspend | User self-service |
| -------------- | -------: | ----: | ------: | -----: | ---------: | ---------: | --------------: | -----: | ----: | --: | ---------: | ---------: | ---------: | ------------: | --------------: | ------------: | ------------: | ------------: | -------------: | ---------------: | ---------------: | -------------: | ------------: | ----------: | ----------: | ----------------: | ---------: | -------------: | -----------: |
| Anonymous | P | P | P* | P* | — | — | — | P | P | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| USER | — | — | — | ✓ | ✓ | ✓ | ✓ | — | — | ✓ | ✓ | — | — | — | — | ✓ | — | — | — | ✓ | ✓ | — | — | — | — | — | — | — | ✓ | — | ✓ |
| ORG_STAFF | — | — | — | ✓ | ✓ | ✓ | ✓ | — | — | ✓ | ✓ | — | — | — | — | ✓ | ✓ | ✓ | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — | ✓ | — | ✓ | — | ✓ |
| ORG_ADMIN | — | — | — | ✓ | ✓ | ✓ | ✓ | — | — | ✓ | ✓ | ✓ | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — | ✓ |
| Platform ADMIN | — | — | — | ✓ | ✓ | ✓ | ✓ | — | — | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |

`P*` refresh and cookie logout are public to the bearer-token guard, but require the refresh cookie, trusted Origin, and custom CSRF header. Domain permissions are defined in `src/auth/permissions.ts`; `ORG_ADMIN` and `ORG_STAFF` permissions are scoped to the token's DB-verified active organisation.

Step 5 adds `loan:read-own` to USER and inherited tenant roles, `loan:read-org` to ORG_STAFF and ORG_ADMIN, and grants `request:decide` to ORG_STAFF as well as ORG_ADMIN. Loan cancellation remains ORG_ADMIN-only.

## Interfaces

- `AuthService`: register, login, refresh, logout, logoutAll, changePassword, switchOrganisation, me, forgotPassword, resetPassword.
- `AuthPrincipal`: immutable database-loaded user, active organisation, session family, verified roles, and permissions.
- `@Public()`, `@RequirePermission(permission)`, `@PlatformRoles(...roles)`, `@OrgRoles(...roles)`, `@CurrentPrincipal()`, and `@AuthThrottle(name)`.
- `MfaService`: reserved `isRequired` and `verify` methods; no implementation is registered.

## Residual risks and deviations

- `201` vs `409` registration reveals account existence. Throttling limits attempts but does not remove this risk.
- TOTP/WebAuthn is not implemented. ORG_ADMIN and ADMIN MFA enforcement is therefore not active; require it before production use for sensitive tenants.
- Forgot-password is an enumeration-resistant stub; reset is unavailable regardless of the feature flag until delivery and token validation exist.
- NIST SP 800-63B-4 recommends a 15-character minimum for single-factor passwords; this step follows the supplied 12-character API contract.
- The three-second refresh grace is a usability/security trade-off. Replays during it are denied and audited but do not revoke the rotated family.
- Cookies are marked Secure even in local development; browser cookie-flow testing requires HTTPS or a test client that sends the cookie explicitly.
- Cross-site SPA deployment is not supported by the selected SameSite=Strict cookie policy.
- No real-Postgres auth e2e run is claimed unless Testcontainers can start a container runtime.

## References

- OWASP ASVS 5.0.0: <https://asvs.owasp.org/>
- OWASP Password Storage Cheat Sheet: <https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html>
- NIST SP 800-63B-4, Password Authenticators: <https://pages.nist.gov/800-63-4/sp800-63b.html>
- RFC 8725, JSON Web Token Best Current Practices: <https://www.rfc-editor.org/rfc/rfc8725.html>
- OWASP CSRF Prevention Cheat Sheet: <https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html>

## Commands

```sh
npm run build
npm run lint
npm test -- --runInBand
npm run test:e2e -- --runInBand
```

## Client token storage and startup session restoration

- Access tokens are held in memory only; they are never written to `localStorage`.
- Refresh tokens remain in the existing `HttpOnly; Secure; SameSite=Strict` cookie with path `/api/v1/auth`.
- On `AuthProvider` startup, `restoreSession()` calls `POST /auth/refresh` using the refresh cookie. The request includes credentials and `X-AccessLoop-CSRF: 1`.
- A successful refresh restores the access token in memory, then the client fetches the complete current user through `GET /users/me`.
- If refresh fails, in-memory auth state is cleared and the unauthenticated state is shown.
- Logout calls `POST /auth/logout` to revoke the refresh family and clears in-memory state.
- CSRF protection is unchanged: refresh and logout require a trusted `Origin` and `X-AccessLoop-CSRF: 1`.

## Organisation switching

- Endpoint: `POST /auth/switch-org` with `{ organisationId }`.
- The service verifies an active `organisationMember` row for the user and organisation before issuing a token for that active organisation.
- Unauthorised or non-member switches are rejected (`404` membership not found).
- The frontend updates memberships and active organisation from `GET /users/me`.

## Test commands

```sh
cd api && npm test
cd api && npm run test:e2e
cd client && npm test
cd client && npm run build
```
