import type { AuthUser } from "./api";

/** Selects the default workspace using the user's platform role and membership. */
export function dashboardPathForUser(user: AuthUser | null): string {
  if (!user) return "/beneficiary/dashboard";
  if (user.platformRole === "ADMIN") return "/admin/dashboard";

  const activeMembership =
    user.memberships.find(
      (membership) => membership.organisationId === user.activeOrganisationId,
    ) ?? user.memberships[0];

  if (activeMembership?.role === "ORG_ADMIN" || activeMembership?.role === "ORG_STAFF") {
    return "/org/dashboard";
  }

  return "/beneficiary/dashboard";
}
