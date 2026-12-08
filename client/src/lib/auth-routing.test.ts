import { describe, expect, it } from "vitest";
import type { AuthUser } from "./api";
import { postLoginPath } from "./auth-routing";

const user = (over: Partial<AuthUser>): AuthUser => ({
  id: "1", email: "a@b.c", fullName: "A", platformRole: "USER", status: "ACTIVE",
  activeOrganisationId: null, memberships: [], createdAt: "", deletedAt: null, ...over,
});
const staff = user({ memberships: [{ organisationId: "o", role: "ORG_STAFF", name: "Org" }] });

describe("postLoginPath", () => {
  it("ignores a stale beneficiary page for staff", () => {
    expect(postLoginPath(staff, "/beneficiary/dashboard")).toBe("/org/dashboard");
    expect(postLoginPath(staff, "/devices")).toBe("/org/dashboard");
  });
  it("keeps a saved page inside the user's own area", () => {
    expect(postLoginPath(staff, "/org/loans")).toBe("/org/loans");
    expect(postLoginPath(user({}), "/devices")).toBe("/devices");
  });
  it("sends admins to the admin dashboard", () => {
    expect(postLoginPath(user({ platformRole: "ADMIN" }), "/beneficiary/requests")).toBe("/admin/dashboard");
  });
  it("uses the role home when nothing was saved", () => {
    expect(postLoginPath(staff)).toBe("/org/dashboard");
  });
});
