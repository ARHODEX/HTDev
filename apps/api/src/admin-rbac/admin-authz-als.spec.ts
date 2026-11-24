import { AdminMembershipStatus, UserRole } from "@zharfa/database";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminAuthorizationService } from "./admin-authorization.service";
import { adminAuthzAls } from "./admin-authz-als";

const staff = { id: "staff-a", role: UserRole.STUDENT };
const staffB = { id: "staff-b", role: UserRole.STUDENT };

function membership(status: AdminMembershipStatus = AdminMembershipStatus.ACTIVE) {
  return {
    id: "membership",
    status,
    permissionVersion: 1,
    roles: [
      {
        role: {
          key: "support",
          archivedAt: null,
          permissions: [{ permission: { key: "tickets.read" } }],
        },
      },
    ],
  };
}

describe("Wave 14 request-scoped RBAC ALS memo", () => {
  const previousFlag = process.env.ADMIN_RBAC_V1;
  afterEach(() => {
    if (previousFlag === undefined) delete process.env.ADMIN_RBAC_V1;
    else process.env.ADMIN_RBAC_V1 = previousFlag;
  });

  it("memoizes membership lookup within one ALS request scope", async () => {
    process.env.ADMIN_RBAC_V1 = "true";
    const findUnique = vi.fn().mockResolvedValue(membership());
    const authz = new AdminAuthorizationService({
      adminMembership: { findUnique },
    } as never);

    await adminAuthzAls.run(new Map(), async () => {
      expect(await authz.hasPermission(staff, "tickets.read")).toBe(true);
      expect(await authz.hasPermission(staff, "tickets.read")).toBe(true);
      expect(await authz.assertAnyPermission(staff, ["tickets.read"]));
    });
    expect(findUnique).toHaveBeenCalledTimes(1);
  });

  it("does not leak snapshots across users in the same request", async () => {
    process.env.ADMIN_RBAC_V1 = "true";
    const findUnique = vi
      .fn()
      .mockResolvedValueOnce(membership())
      .mockResolvedValueOnce(membership(AdminMembershipStatus.DISABLED));
    const authz = new AdminAuthorizationService({
      adminMembership: { findUnique },
    } as never);

    await adminAuthzAls.run(new Map(), async () => {
      expect(await authz.hasPermission(staff, "tickets.read")).toBe(true);
      expect(await authz.hasPermission(staffB, "tickets.read")).toBe(false);
    });
    expect(findUnique).toHaveBeenCalledTimes(2);
  });

  it("re-resolves on the next request so revocation is visible", async () => {
    process.env.ADMIN_RBAC_V1 = "true";
    const findUnique = vi
      .fn()
      .mockResolvedValueOnce(membership())
      .mockResolvedValueOnce(membership(AdminMembershipStatus.DISABLED));
    const authz = new AdminAuthorizationService({
      adminMembership: { findUnique },
    } as never);

    await adminAuthzAls.run(new Map(), async () => {
      expect(await authz.hasPermission(staff, "tickets.read")).toBe(true);
    });
    await adminAuthzAls.run(new Map(), async () => {
      expect(await authz.hasPermission(staff, "tickets.read")).toBe(false);
    });
    expect(findUnique).toHaveBeenCalledTimes(2);
  });

  it("OWNER skips membership reads even inside ALS", async () => {
    const findUnique = vi.fn();
    const authz = new AdminAuthorizationService({
      adminMembership: { findUnique },
    } as never);
    await adminAuthzAls.run(new Map(), async () => {
      const snap = await authz.resolveSnapshot({
        id: "owner",
        role: UserRole.OWNER,
      });
      expect(snap.isOwner).toBe(true);
      expect(await authz.hasPermission({ id: "owner", role: UserRole.OWNER }, "orders.refund")).toBe(
        true,
      );
    });
    expect(findUnique).not.toHaveBeenCalled();
  });
});
