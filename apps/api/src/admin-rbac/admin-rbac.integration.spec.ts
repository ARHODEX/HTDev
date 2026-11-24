import { afterAll, beforeAll, describe, expect, it } from "vitest";
/**
 * Isolated DB integration for Wave 11 RBAC.
 * Requires DATABASE_URL pointing at a disposable DB (e.g. zharfa_wave12_test).
 */
import { AdminMembershipStatus, PrismaClient, UserRole } from "@zharfa/database";
import { AdminAuthorizationService } from "./admin-authorization.service";
import { AdminRolesService } from "./admin-roles.service";

const prisma = new PrismaClient();
const run = process.env.WAVE11_RBAC_INTEGRATION === "1";
const ISOLATED_RBAC_DB = /^\/zharfa_wave1[12]_test(?:_[a-z0-9_]+)?$/;
if (run) {
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (!["127.0.0.1", "localhost"].includes(url.hostname) ||
      !ISOLATED_RBAC_DB.test(url.pathname)) {
    throw new Error("RBAC mutation tests require an isolated local zharfa_wave11_test or zharfa_wave12_test database");
  }
}

(run ? describe : describe.skip)("Wave 11 RBAC integration (isolated DB)", () => {
  const authz = new AdminAuthorizationService(prisma as never);
  const roles = new AdminRolesService(prisma as never, authz);
  let ownerId: string;
  let staffUserId: string;
  let membershipId: string;

  beforeAll(async () => {
    process.env.ADMIN_RBAC_V1 = "true";
    await authz.ensurePermissionCatalogSeeded();

    const owner = await prisma.user.upsert({
      where: { email: "wave11-owner@test.local" },
      create: {
        email: "wave11-owner@test.local",
        username: "w11owner",
        usernameNormalized: "w11owner",
        displayName: "W11 Owner",
        role: UserRole.OWNER,
      },
      update: { role: UserRole.OWNER },
    });
    ownerId = owner.id;
    await roles.ensureDefaultTemplates(owner);

    const staff = await prisma.user.upsert({
      where: { email: "wave11-staff@test.local" },
      create: {
        email: "wave11-staff@test.local",
        username: "w11staff",
        usernameNormalized: "w11staff",
        displayName: "W11 Staff",
        role: UserRole.STUDENT,
      },
      update: { role: UserRole.STUDENT },
    });
    staffUserId = staff.id;

    await prisma.adminMembership.deleteMany({ where: { userId: staffUserId } });
    const support = await prisma.adminRole.findUniqueOrThrow({
      where: { key: "support_readonly" },
    });
    const membership = await prisma.adminMembership.create({
      data: {
        userId: staffUserId,
        status: AdminMembershipStatus.ACTIVE,
        roles: { create: [{ roleId: support.id, assignedById: ownerId }] },
      },
    });
    membershipId = membership.id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("OWNER resolves full permission set", async () => {
    const snap = await authz.resolveSnapshot({
      id: ownerId,
      role: UserRole.OWNER,
    });
    expect(snap.isOwner).toBe(true);
    expect(snap.permissions.length).toBeGreaterThan(20);
  });

  it("STAFF has support template permissions only", async () => {
    const snap = await authz.resolveSnapshot({
      id: staffUserId,
      role: UserRole.STUDENT,
    });
    expect(snap.isStaff).toBe(true);
    expect(snap.permissions).toContain("tickets.read");
    expect(snap.permissions).not.toContain("orders.refund");
    expect(snap.permissions).not.toContain("roles.manage");
  });

  it("disabling membership revokes permissions without logout", async () => {
    await prisma.adminMembership.update({
      where: { id: membershipId },
      data: {
        status: AdminMembershipStatus.DISABLED,
        disabledAt: new Date(),
        permissionVersion: { increment: 1 },
      },
    });
    const snap = await authz.resolveSnapshot({
      id: staffUserId,
      role: UserRole.STUDENT,
    });
    expect(snap.isStaff).toBe(false);
    expect(snap.permissions).toEqual([]);

    await prisma.adminMembership.update({
      where: { id: membershipId },
      data: {
        status: AdminMembershipStatus.ACTIVE,
        disabledAt: null,
        permissionVersion: { increment: 1 },
      },
    });
  });

  it("removing a permission from role bumps member version and drops access", async () => {
    const before = await prisma.adminMembership.findUniqueOrThrow({
      where: { id: membershipId },
    });
    const support = await prisma.adminRole.findUniqueOrThrow({
      where: { key: "support_readonly" },
      include: { permissions: { include: { permission: true } } },
    });
    const tickets = support.permissions.find(
      (p) => p.permission.key === "tickets.read",
    );
    expect(tickets).toBeTruthy();
    await prisma.adminRolePermission.delete({
      where: {
        roleId_permissionId: {
          roleId: support.id,
          permissionId: tickets!.permissionId,
        },
      },
    });
    await authz.bumpAllMembersOfRole(support.id);
    const after = await prisma.adminMembership.findUniqueOrThrow({
      where: { id: membershipId },
    });
    expect(after.permissionVersion).toBeGreaterThan(before.permissionVersion);
    const snap = await authz.resolveSnapshot({
      id: staffUserId,
      role: UserRole.STUDENT,
    });
    expect(snap.permissions).not.toContain("tickets.read");

    // restore for cleanliness
    await prisma.adminRolePermission.create({
      data: { roleId: support.id, permissionId: tickets!.permissionId },
    });
  });
});
