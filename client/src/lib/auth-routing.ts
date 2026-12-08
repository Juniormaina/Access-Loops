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

/**
 * Where to go after signing in. A page the user tried to open earlier is only
 * honoured when it belongs to their own workspace (/org, /admin, /beneficiary);
 * otherwise a stale link such as a beneficiary page would override their role.
 */
export function postLoginPath(user: AuthUser | null, from?: string | null): string {
  const home = dashboardPathForUser(user);
  if (!from) return home;
  const area = (path: string) => path.split("/")[1];
  const homeArea = area(home);
  const sharesArea =
    area(from) === homeArea ||
    (homeArea === "beneficiary" && area(from) === "devices");
  return sharesArea ? from : home;
}
