import type { AuthUser } from "./api";

/** Default landing page for a signed-in user, based on their role. */
export function homePathFor(user: AuthUser | null): string {
  if (!user) return "/login";
  if (user.platformRole === "ADMIN") return "/admin/dashboard";
  const activeRole = user.memberships.find(
    (membership) => membership.organisationId === user.activeOrganisationId,
  )?.role;
  if (activeRole === "ORG_ADMIN" || activeRole === "ORG_STAFF") {
    return "/org/dashboard";
  }
  return "/beneficiary/dashboard";
}
