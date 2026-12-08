import { describe, expect, it } from "vitest";
import type { AuthUser } from "./api";
import { homePathFor } from "./roleHome";

const base: AuthUser = {
  id: "1",
  email: "a@b.c",
  fullName: "A",
  platformRole: "USER",
  status: "ACTIVE",
  activeOrganisationId: null,
  memberships: [],
  createdAt: "",
  deletedAt: null,
};

describe("homePathFor", () => {
  it("sends platform admins to the admin dashboard", () => {
    expect(homePathFor({ ...base, platformRole: "ADMIN" })).toBe("/admin/dashboard");
  });
  it("sends org admins and staff to the org dashboard", () => {
    for (const role of ["ORG_ADMIN", "ORG_STAFF"]) {
      expect(
        homePathFor({
          ...base,
          activeOrganisationId: "o1",
          memberships: [{ organisationId: "o1", role, name: "Org" }],
        }),
      ).toBe("/org/dashboard");
    }
  });
  it("sends everyone else to the beneficiary dashboard", () => {
    expect(homePathFor(base)).toBe("/beneficiary/dashboard");
  });
});
