import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { AdminMembershipStatus, Prisma, UserRole, type User } from "@zharfa/database";
import { redactAuditMetadata } from "../admin/audit-redact";
import { PrismaService } from "../prisma/prisma.service";
import { AdminAuthorizationService, type AdminAuthzSnapshot } from "./admin-authorization.service";
import { isAdminRbacV1Enabled, isKnownAdminPermission } from "./permission-catalog";

type Actor = Pick<User, "id" | "role">;

@Injectable()
export class AdminStaffService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authz: AdminAuthorizationService,
  ) {}

  private assertOwner(actor: Actor) {
    if (actor.role !== UserRole.OWNER) {
      throw new ForbiddenException({
        code: "OWNER_ONLY",
        message: "Staff management mutations are OWNER-only in v1",
      });
    }
  }

  private async mutate<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    try {
      return await this.prisma.$transaction(work, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError &&
          ["P2002", "P2034"].includes(error.code)) {
        throw new ConflictException("Membership changed concurrently or already exists; refresh and retry");
      }
      throw error;
    }
  }

  private async assertRoles(tx: Prisma.TransactionClient, actor: AdminAuthzSnapshot, roleIds: string[]) {
    const roles = await tx.adminRole.findMany({
      where: { id: { in: roleIds }, archivedAt: null },
      include: { permissions: { include: { permission: true } } },
    });
    if (roles.length !== new Set(roleIds).size) {
      throw new BadRequestException("One or more roles not found");
    }
    this.authz.assertCanGrantPermissions(actor, [
      ...new Set(roles.flatMap((r) => r.permissions.map((p) => p.permission.key))),
    ]);
  }

  async list() {
    const rows = await this.prisma.adminMembership.findMany({
      orderBy: { updatedAt: "desc" },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            username: true,
            displayName: true,
            role: true,
            phone: true,
          },
        },
        roles: {
          include: { role: { include: { permissions: { include: { permission: true } } } } },
        },
      },
    });
    return rows.map((m) => ({
      id: m.id,
      status: m.status,
      permissionVersion: m.permissionVersion,
      notes: m.notes,
      createdAt: m.createdAt,
      updatedAt: m.updatedAt,
      disabledAt: m.disabledAt,
      user: m.user,
      roles: m.roles.filter((r) => !r.role.archivedAt).map((r) => ({ id: r.role.id, key: r.role.key, nameFa: r.role.nameFa })),
      effectivePermissions: isAdminRbacV1Enabled() && m.status === AdminMembershipStatus.ACTIVE
        ? [...new Set(m.roles.filter((r) => !r.role.archivedAt)
          .flatMap((r) => r.role.permissions.map((p) => p.permission.key))
          .filter(isKnownAdminPermission))].sort()
        : [],
    }));
  }

  async listAudit() {
    const rows = await this.prisma.adminAuthzAudit.findMany({
      where: { action: { startsWith: "staff." } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 100,
      select: {
        id: true, action: true, summary: true, createdAt: true, metadata: true,
        actor: { select: { id: true, displayName: true } },
        target: { select: { id: true, displayName: true } },
      },
    });
    return rows.map((row) => ({ ...row, metadata: redactAuditMetadata(row.metadata) }));
  }

  async create(
    actor: Actor,
    input: { userId?: string; phone?: string; roleIds: string[]; notes?: string },
  ) {
    this.assertOwner(actor);
    const actorSnap = await this.authz.resolveSnapshot(actor);
    const membershipId = await this.mutate(async (tx) => {
      const user = await this.resolveStaffCandidate(tx, input);
      if (user.role === UserRole.OWNER) {
        throw new BadRequestException("OWNER accounts do not use AdminMembership");
      }
      if (user.role === UserRole.INSTRUCTOR) {
        // Instructors stay INSTRUCTOR; membership is additive for admin surface only.
      }
      const existing = await tx.adminMembership.findUnique({ where: { userId: user.id } });
      if (existing) throw new BadRequestException("Membership already exists; update instead");
      await this.assertRoles(tx, actorSnap, input.roleIds);
      const membership = await tx.adminMembership.create({
        data: {
          userId: user.id,
          status: AdminMembershipStatus.ACTIVE,
          notes: input.notes ?? null,
          roles: {
            create: [...new Set(input.roleIds)].map((roleId) => ({
              roleId,
              assignedById: actor.id,
            })),
          },
        },
      });
      await this.authz.writeAudit(
        {
          actorUserId: actor.id,
          targetUserId: user.id,
          action: "staff.create",
          summary: "Created admin membership",
          metadata: { membershipId: membership.id, roleIds: input.roleIds },
        },
        tx,
      );
      return membership.id;
    });
    return this.getRow(membershipId);
  }

  private async resolveStaffCandidate(
    tx: Prisma.TransactionClient,
    input: { userId?: string; phone?: string },
  ) {
    const userId = input.userId?.trim();
    const phone = input.phone?.trim();
    if (!userId && !phone) {
      throw new BadRequestException("Provide userId or phone");
    }
    if (userId && phone) {
      throw new BadRequestException("Provide only one of userId or phone");
    }
    if (userId) {
      const user = await tx.user.findUnique({ where: { id: userId } });
      if (!user) throw new NotFoundException("User not found");
      return user;
    }
    const user = await tx.user.findFirst({ where: { phone: phone! } });
    if (!user) throw new NotFoundException("User not found for phone");
    return user;
  }

  async update(
    actor: Actor,
    membershipId: string,
    input: { status?: AdminMembershipStatus; roleIds?: string[]; notes?: string },
  ) {
    this.assertOwner(actor);
    const actorSnap = await this.authz.resolveSnapshot(actor);
    await this.mutate(async (tx) => {
      const membership = await tx.adminMembership.findUnique({
        where: { id: membershipId },
        include: { user: true },
      });
      if (!membership) throw new NotFoundException();
      if (membership.user.role === UserRole.OWNER) {
        throw new ForbiddenException({ code: "PROTECTED_OWNER", message: "OWNER accounts cannot be changed through staff management" });
      }
      if (input.roleIds !== undefined) {
        await this.assertRoles(tx, actorSnap, input.roleIds);
        await tx.adminUserRole.deleteMany({ where: { membershipId } });
        await tx.adminUserRole.createMany({
          data: [...new Set(input.roleIds)].map((roleId) => ({ membershipId, roleId, assignedById: actor.id })),
        });
      }
      await tx.adminMembership.update({
        where: { id: membershipId },
        data: {
          status: input.status,
          notes: input.notes,
          disabledAt: input.status === AdminMembershipStatus.DISABLED
            ? new Date() : input.status === AdminMembershipStatus.ACTIVE ? null : undefined,
          permissionVersion: { increment: 1 },
        },
      });
      await this.authz.writeAudit({
        actorUserId: actor.id,
        targetUserId: membership.userId,
        action: "staff.update",
        summary: "Updated admin membership",
        // Audit the fields and grants, never unrestricted membership notes.
        metadata: {
          membershipId, fields: Object.keys(input),
          ...(input.status !== undefined ? { status: input.status } : {}),
          ...(input.roleIds !== undefined ? { roleIds: input.roleIds } : {}),
        },
      }, tx);
    });
    return this.getRow(membershipId);
  }

  private async getRow(membershipId: string) {
    const row = (await this.list()).find((m) => m.id === membershipId);
    if (!row) throw new NotFoundException();
    return row;
  }
}
