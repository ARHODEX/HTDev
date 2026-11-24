import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  AdminMembershipStatus,
  UserRole,
  type User,
  type Prisma,
} from "@zharfa/database";
import { PrismaService } from "../prisma/prisma.service";
import { redactAuditMetadata } from "../admin/audit-redact";
import {
  ADMIN_PERMISSION_CATALOG,
  isAdminRbacV1Enabled,
  isKnownAdminPermission,
  isOwnerGrantOnlyPermission,
} from "./permission-catalog";
import { adminAuthzAls } from "./admin-authz-als";

export type AdminAuthzSnapshot = {
  userId: string;
  isOwner: boolean;
  isStaff: boolean;
  membershipId: string | null;
  permissionVersion: number | null;
  permissions: string[];
  roleKeys: string[];
};

@Injectable()
export class AdminAuthorizationService {
  constructor(private readonly prisma: PrismaService) {}

  rbacEnabled(): boolean {
    return isAdminRbacV1Enabled();
  }

  /**
   * Resolve authz once per request (ALS memo). Keys are user-scoped.
   * Never shared across requests — revocation applies on the next HTTP call.
   */
  async resolveSnapshot(user: Pick<User, "id" | "role">): Promise<AdminAuthzSnapshot> {
    const store = adminAuthzAls.getStore();
    const key = `${user.id}:${user.role}`;
    if (store) {
      const hit = store.get(key);
      if (hit) return hit;
      const pending = this.resolveSnapshotUncached(user);
      store.set(key, pending);
      return pending;
    }
    return this.resolveSnapshotUncached(user);
  }

  private async resolveSnapshotUncached(
    user: Pick<User, "id" | "role">,
  ): Promise<AdminAuthzSnapshot> {
    if (user.role === UserRole.OWNER) {
      return {
        userId: user.id,
        isOwner: true,
        isStaff: false,
        membershipId: null,
        permissionVersion: null,
        permissions: [...ADMIN_PERMISSION_CATALOG.map((p) => p.key)],
        roleKeys: ["__owner__"],
      };
    }

    if (!this.rbacEnabled()) {
      return {
        userId: user.id, isOwner: false, isStaff: false, membershipId: null,
        permissionVersion: null, permissions: [], roleKeys: [],
      };
    }

    const membership = await this.prisma.adminMembership.findUnique({
      where: { userId: user.id },
      include: {
        roles: {
          include: {
            role: {
              include: {
                permissions: { include: { permission: true } },
              },
            },
          },
        },
      },
    });

    if (!membership || membership.status !== AdminMembershipStatus.ACTIVE) {
      return {
        userId: user.id,
        isOwner: false,
        isStaff: false,
        membershipId: membership?.id ?? null,
        permissionVersion: membership?.permissionVersion ?? null,
        permissions: [],
        roleKeys: [],
      };
    }

    const permissions = new Set<string>();
    const roleKeys: string[] = [];
    for (const link of membership.roles) {
      if (link.role.archivedAt) continue;
      roleKeys.push(link.role.key);
      for (const rp of link.role.permissions) {
        if (isKnownAdminPermission(rp.permission.key)) permissions.add(rp.permission.key);
      }
    }

    return {
      userId: user.id,
      isOwner: false,
      isStaff: true,
      membershipId: membership.id,
      permissionVersion: membership.permissionVersion,
      permissions: [...permissions],
      roleKeys,
    };
  }

  async hasPermission(
    user: Pick<User, "id" | "role">,
    permissionKey: string,
  ): Promise<boolean> {
    if (user.role === UserRole.OWNER) return true;
    if (!this.rbacEnabled() || !isKnownAdminPermission(permissionKey)) return false;
    const snap = await this.resolveSnapshot(user);
    return snap.isStaff && snap.permissions.includes(permissionKey);
  }

  async assertPermission(
    user: Pick<User, "id" | "role">,
    permissionKey: string,
  ): Promise<void> {
    if (user.role === UserRole.OWNER) return;
    if (!this.rbacEnabled()) throw new NotFoundException();
    if (!isKnownAdminPermission(permissionKey)) {
      throw new ForbiddenException({
        code: "UNKNOWN_PERMISSION",
        message: "Unknown permission key",
      });
    }
    const ok = await this.hasPermission(user, permissionKey);
    if (!ok) {
      throw new ForbiddenException({
        code: "ADMIN_PERMISSION_DENIED",
        message: "Missing admin permission",
        permission: permissionKey,
      });
    }
  }

  async assertAnyPermission(
    user: Pick<User, "id" | "role">,
    permissionKeys: string[],
  ): Promise<void> {
    if (user.role === UserRole.OWNER) return;
    if (!this.rbacEnabled()) throw new NotFoundException();
    if (permissionKeys.length === 0) {
      throw new ForbiddenException({
        code: "ADMIN_ENDPOINT_UNCLASSIFIED",
        message: "Admin endpoint has no permission classification",
      });
    }
    const snap = await this.resolveSnapshot(user);
    if (!snap.isStaff) throw new NotFoundException();
    const ok = permissionKeys.some((k) => isKnownAdminPermission(k) && snap.permissions.includes(k));
    if (!ok) {
      throw new ForbiddenException({
        code: "ADMIN_PERMISSION_DENIED",
        message: "Missing admin permission",
        permissions: permissionKeys,
      });
    }
  }

  /** Bump permissionVersion so existing sessions re-resolve on next request. */
  async bumpMembershipVersion(membershipId: string): Promise<void> {
    await this.prisma.adminMembership.update({
      where: { id: membershipId },
      data: { permissionVersion: { increment: 1 } },
    });
  }

  async bumpMembershipVersionByUserId(userId: string): Promise<void> {
    const m = await this.prisma.adminMembership.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (m) await this.bumpMembershipVersion(m.id);
  }

  async bumpAllMembersOfRole(roleId: string): Promise<void> {
    const links = await this.prisma.adminUserRole.findMany({
      where: { roleId },
      select: { membershipId: true },
    });
    for (const link of links) {
      await this.bumpMembershipVersion(link.membershipId);
    }
  }

  /**
   * Grant-set must be subset of actor's permissions (OWNER has all).
   * ownerGrantOnly keys require OWNER actor.
   */
  assertCanGrantPermissions(
    actor: AdminAuthzSnapshot,
    permissionKeys: string[],
  ): void {
    for (const key of permissionKeys) {
      if (!isKnownAdminPermission(key)) {
        throw new ForbiddenException({
          code: "UNKNOWN_PERMISSION",
          message: `Unknown permission: ${key}`,
        });
      }
      if (isOwnerGrantOnlyPermission(key) && !actor.isOwner) {
        throw new ForbiddenException({
          code: "OWNER_GRANT_ONLY",
          message: `Only OWNER may grant ${key}`,
          permission: key,
        });
      }
      if (!actor.isOwner && !actor.permissions.includes(key)) {
        throw new ForbiddenException({
          code: "PRIVILEGE_ESCALATION",
          message: "Cannot grant a permission you do not hold",
          permission: key,
        });
      }
    }
  }

  async writeAudit(input: {
    actorUserId?: string | null;
    targetUserId?: string | null;
    action: string;
    summary: string;
    metadata?: Record<string, unknown>;
  }, db: Prisma.TransactionClient = this.prisma): Promise<void> {
    await db.adminAuthzAudit.create({
      data: {
        actorUserId: input.actorUserId ?? null,
        targetUserId: input.targetUserId ?? null,
        action: input.action,
        summary: input.summary,
        metadata: (redactAuditMetadata(input.metadata) ?? undefined) as Prisma.InputJsonValue | undefined,
      },
    });
  }

  /** Seed catalog rows (idempotent upsert by key). */
  async ensurePermissionCatalogSeeded(): Promise<number> {
    let n = 0;
    for (const def of ADMIN_PERMISSION_CATALOG) {
      await this.prisma.adminPermission.upsert({
        where: { key: def.key },
        create: {
          key: def.key,
          domain: def.domain,
          labelFa: def.labelFa,
          description: def.description ?? null,
          ownerGrantOnly: def.ownerGrantOnly ?? false,
        },
        update: {
          domain: def.domain,
          labelFa: def.labelFa,
          description: def.description ?? null,
          ownerGrantOnly: def.ownerGrantOnly ?? false,
        },
      });
      n += 1;
    }
    return n;
  }
}
