import { ForbiddenException } from "@nestjs/common";
import { AdminMembershipStatus, UserRole } from "@zharfa/database";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminAuthorizationService } from "./admin-authorization.service";
import { AdminRolesService } from "./admin-roles.service";
import { AdminStaffService } from "./admin-staff.service";

const owner = { id: "owner", role: UserRole.OWNER };
const staff = { id: "staff", role: UserRole.STUDENT };

function membership(status: AdminMembershipStatus = AdminMembershipStatus.ACTIVE) {
  return {
    id: "membership", status, permissionVersion: 4,
    roles: [
      { role: { key: "support", archivedAt: null, permissions: [
        { permission: { key: "tickets.read" } },
        { permission: { key: "unregistered.dangerous" } },
      ] } },
      { role: { key: "archived", archivedAt: new Date(), permissions: [
        { permission: { key: "orders.refund" } },
      ] } },
    ],
  };
}

describe("RBAC core service boundaries", () => {
  const previousFlag = process.env.ADMIN_RBAC_V1;
  afterEach(() => {
    if (previousFlag === undefined) delete process.env.ADMIN_RBAC_V1;
    else process.env.ADMIN_RBAC_V1 = previousFlag;
  });

  it("rejects every staff and role mutation even if STAFF holds management grants", async () => {
    const authz = { resolveSnapshot: vi.fn().mockResolvedValue({
      isOwner: false, isStaff: true, permissions: ["roles.manage", "staff.manage"],
    }) };
    const roles = new AdminRolesService({} as never, authz as never);
    const memberships = new AdminStaffService({} as never, authz as never);
    await expect(roles.createRole(staff, { key: "staff_admin", nameFa: "test", permissionKeys: [] })).rejects.toBeInstanceOf(ForbiddenException);
    await expect(roles.updateRole(staff, "role", { permissionKeys: [] })).rejects.toBeInstanceOf(ForbiddenException);
    await expect(roles.archiveRole(staff, "role")).rejects.toBeInstanceOf(ForbiddenException);
    await expect(roles.ensureDefaultTemplates(staff)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(memberships.create(staff, { userId: staff.id, roleIds: [] })).rejects.toBeInstanceOf(ForbiddenException);
    await expect(memberships.update(staff, "membership", { roleIds: [] })).rejects.toBeInstanceOf(ForbiddenException);
    expect(authz.resolveSnapshot).not.toHaveBeenCalled();
  });

  it("excludes archived roles and unregistered DB permission keys", async () => {
    process.env.ADMIN_RBAC_V1 = "true";
    const db = { adminMembership: { findUnique: vi.fn().mockResolvedValue(membership()) } };
    const authz = new AdminAuthorizationService(db as never);
    const snapshot = await authz.resolveSnapshot(staff);
    expect(snapshot.permissions).toEqual(["tickets.read"]);
    expect(snapshot.roleKeys).toEqual(["support"]);
    process.env.ADMIN_RBAC_V1 = "true";
    expect(await authz.hasPermission(staff, "unregistered.dangerous")).toBe(false);
    await expect(authz.assertAnyPermission(staff, ["unregistered.dangerous"])).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("reads membership again after deactivation instead of reusing a session snapshot", async () => {
    const db = { adminMembership: { findUnique: vi.fn()
      .mockResolvedValueOnce(membership())
      .mockResolvedValueOnce(membership(AdminMembershipStatus.DISABLED)) } };
    const authz = new AdminAuthorizationService(db as never);
    process.env.ADMIN_RBAC_V1 = "true";
    expect(await authz.hasPermission(staff, "tickets.read")).toBe(true);
    expect(await authz.hasPermission(staff, "tickets.read")).toBe(false);
    expect(db.adminMembership.findUnique).toHaveBeenCalledTimes(2);
  });

  it("resolves no STAFF privileges while the feature is disabled without reading RBAC tables", async () => {
    delete process.env.ADMIN_RBAC_V1;
    const authz = new AdminAuthorizationService({} as never);
    expect(await authz.resolveSnapshot(staff)).toMatchObject({ isStaff: false, permissions: [], roleKeys: [] });
  });

  it("does not access membership tables for OWNER compatibility", async () => {
    const authz = new AdminAuthorizationService({} as never);
    delete process.env.ADMIN_RBAC_V1;
    expect((await authz.resolveSnapshot(owner)).isOwner).toBe(true);
    expect(await authz.hasPermission(owner, "orders.refund")).toBe(true);
  });

  it("redacts secrets using the same transaction client as the mutation", async () => {
    const tx = { adminAuthzAudit: { create: vi.fn().mockResolvedValue({}) } };
    const authz = new AdminAuthorizationService({} as never);
    await authz.writeAudit({ actorUserId: owner.id, action: "roles.update", summary: "Updated role", metadata: {
      token: "secret", nested: { privateKey: "private", permissions: ["tickets.read"], values: ["Bearer secret", ["Bearer nested-secret"]] },
    } }, tx as never);
    expect(tx.adminAuthzAudit.create).toHaveBeenCalledWith({ data: {
      actorUserId: owner.id, targetUserId: null, action: "roles.update", summary: "Updated role",
      metadata: { token: "[redacted]", nested: { privateKey: "[redacted]", permissions: ["tickets.read"], values: ["Bearer [redacted]", ["Bearer [redacted]"]] } },
    } });
  });

  it("protects an OWNER even if an old membership row exists", async () => {
    const tx = { adminMembership: { findUnique: vi.fn().mockResolvedValue({ id: "legacy", user: owner }), update: vi.fn() } };
    const db = { $transaction: vi.fn(async (callback: (transaction: unknown) => unknown) => callback(tx)) };
    const authz = new AdminAuthorizationService(db as never);
    const memberships = new AdminStaffService(db as never, authz);
    await expect(memberships.update(owner, "legacy", { status: AdminMembershipStatus.DISABLED })).rejects.toBeInstanceOf(ForbiddenException);
    expect(tx.adminMembership.update).not.toHaveBeenCalled();
  });
});
