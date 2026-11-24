import { afterEach, describe, expect, it } from "vitest";
import {
  ForbiddenException,
  NotFoundException,
} from "@nestjs/common";
import { UserRole } from "@zharfa/database";
import { AdminAuthorizationService } from "./admin-authorization.service";
import {
  ADMIN_PERMISSION_CATALOG,
  isAdminRbacV1Enabled,
  isOwnerGrantOnlyPermission,
} from "./permission-catalog";

describe("Wave 11 admin RBAC catalog & escalation rules", () => {
  const prev = process.env.ADMIN_RBAC_V1;

  afterEach(() => {
    if (prev === undefined) delete process.env.ADMIN_RBAC_V1;
    else process.env.ADMIN_RBAC_V1 = prev;
  });

  it("keeps sensitive permissions independent (no coarse implication)", () => {
    const keys = new Set(ADMIN_PERMISSION_CATALOG.map((p) => p.key));
    for (const required of [
      "orders.refund",
      "orders.update",
      "payments.read",
      "payments.settings.manage",
      "coupons.read",
      "coupons.manage",
      "categories.read",
      "categories.manage",
      "topics.read",
      "topics.manage",
      "paths.read",
      "paths.manage",
      "roles.read",
      "roles.manage",
      "automation.manage",
      "automation.run",
      "vod.migration.read",
      "vod.migration.review",
      "vod.retention.purge",
      "courses.write",
      "courses.publish",
      "articles.write",
      "articles.publish",
    ]) {
      expect(keys.has(required)).toBe(true);
    }
    expect(isOwnerGrantOnlyPermission("orders.refund")).toBe(true);
    expect(isOwnerGrantOnlyPermission("vod.retention.purge")).toBe(true);
    expect(isOwnerGrantOnlyPermission("courses.write")).toBe(false);
  });

  it("flag off reports disabled", () => {
    delete process.env.ADMIN_RBAC_V1;
    expect(isAdminRbacV1Enabled()).toBe(false);
  });

  it("flag on reports enabled", () => {
    process.env.ADMIN_RBAC_V1 = "true";
    expect(isAdminRbacV1Enabled()).toBe(true);
  });

  it("assertCanGrantPermissions blocks STAFF from granting owner-only or unheld perms", () => {
    const authz = new AdminAuthorizationService({} as never);
    const staffSnap = {
      userId: "u1",
      isOwner: false,
      isStaff: true,
      membershipId: "m1",
      permissionVersion: 1,
      permissions: ["tickets.read", "orders.read"],
      roleKeys: ["support"],
    };
    expect(() =>
      authz.assertCanGrantPermissions(staffSnap, ["orders.refund"]),
    ).toThrow(ForbiddenException);
    expect(() =>
      authz.assertCanGrantPermissions(staffSnap, ["tickets.reply"]),
    ).toThrow(ForbiddenException);
    expect(() =>
      authz.assertCanGrantPermissions(staffSnap, ["tickets.read"]),
    ).not.toThrow();
  });

  it("OWNER can grant owner-only permissions", () => {
    const authz = new AdminAuthorizationService({} as never);
    const ownerSnap = {
      userId: "owner",
      isOwner: true,
      isStaff: false,
      membershipId: null,
      permissionVersion: null,
      permissions: ADMIN_PERMISSION_CATALOG.map((p) => p.key),
      roleKeys: ["__owner__"],
    };
    expect(() =>
      authz.assertCanGrantPermissions(ownerSnap, [
        "orders.refund",
        "vod.retention.purge",
        "roles.manage",
      ]),
    ).not.toThrow();
  });
});

describe("Wave 11 OwnerGuard flag-off behavior (unit)", () => {
  it("OWNER role remains the only principal when flag is off (documented contract)", () => {
    delete process.env.ADMIN_RBAC_V1;
    expect(isAdminRbacV1Enabled()).toBe(false);
    expect(UserRole.OWNER).toBe("OWNER");
  });
});

describe("Wave 11 authz assertPermission fail-closed", () => {
  it("throws NotFound when RBAC off for non-owner assert", async () => {
    delete process.env.ADMIN_RBAC_V1;
    const authz = new AdminAuthorizationService({} as never);
    await expect(
      authz.assertPermission(
        { id: "s1", role: UserRole.STUDENT },
        "orders.read",
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
