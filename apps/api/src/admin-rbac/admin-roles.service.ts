import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma, UserRole, type User } from "@zharfa/database";
import { redactAuditMetadata } from "../admin/audit-redact";
import { PrismaService } from "../prisma/prisma.service";
import { AdminAuthorizationService } from "./admin-authorization.service";
import { ADMIN_PERMISSION_CATALOG } from "./permission-catalog";

type Actor = Pick<User, "id" | "role">;

@Injectable()
export class AdminRolesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authz: AdminAuthorizationService,
  ) {}

  private assertOwner(actor: Actor) {
    if (actor.role !== UserRole.OWNER) {
      throw new ForbiddenException({
        code: "OWNER_ONLY",
        message: "Role management mutations are OWNER-only in v1",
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
        throw new ConflictException("Role changed concurrently or its key already exists; refresh and retry");
      }
      throw error;
    }
  }

  async listCatalog() {
    return ADMIN_PERMISSION_CATALOG;
  }

  async listRoles() {
    const roles = await this.prisma.adminRole.findMany({
      where: { archivedAt: null },
      orderBy: { nameFa: "asc" },
      include: {
        permissions: { include: { permission: true } },
        _count: { select: { members: true } },
      },
    });
    return roles.map((r) => ({
      id: r.id,
      key: r.key,
      nameFa: r.nameFa,
      description: r.description,
      isSystem: r.isSystem,
      memberCount: r._count.members,
      permissions: r.permissions.map((p) => ({
        key: p.permission.key,
        labelFa: p.permission.labelFa,
        domain: p.permission.domain,
        ownerGrantOnly: p.permission.ownerGrantOnly,
      })),
      updatedAt: r.updatedAt,
    }));
  }

  async listAudit() {
    const rows = await this.prisma.adminAuthzAudit.findMany({
      where: { action: { startsWith: "roles." } },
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

  async createRole(
    actor: Actor,
    input: { key: string; nameFa: string; description?: string; permissionKeys: string[] },
  ) {
    this.assertOwner(actor);
    const actorSnap = await this.authz.resolveSnapshot(actor);
    this.authz.assertCanGrantPermissions(actorSnap, input.permissionKeys);
    const key = input.key.trim().toLowerCase().replace(/\s+/g, "_");
    if (!/^[a-z][a-z0-9_]{1,63}$/.test(key) || input.nameFa.trim().length < 2) {
      throw new BadRequestException("Invalid role key or name");
    }
    await this.authz.ensurePermissionCatalogSeeded();
    return this.mutate(async (tx) => {
      const perms = await tx.adminPermission.findMany({
        where: { key: { in: input.permissionKeys } },
      });
      if (perms.length !== new Set(input.permissionKeys).size) {
        throw new BadRequestException("Unknown permission in set");
      }
      const role = await tx.adminRole.create({
        data: {
          key,
          nameFa: input.nameFa.trim(),
          description: input.description ?? null,
          isSystem: false,
          updatedById: actor.id,
          permissions: { create: perms.map((p) => ({ permissionId: p.id })) },
        },
        include: { permissions: { include: { permission: true } } },
      });
      await this.authz.writeAudit({
        actorUserId: actor.id,
        action: "roles.create",
        summary: `Created role ${key}`,
        metadata: { roleId: role.id, permissionKeys: input.permissionKeys },
      }, tx);
      return role;
    });
  }

  async updateRole(
    actor: Actor,
    roleId: string,
    input: { nameFa?: string; description?: string; permissionKeys?: string[] },
  ) {
    this.assertOwner(actor);
    const actorSnap = await this.authz.resolveSnapshot(actor);
    if (input.nameFa !== undefined && input.nameFa.trim().length < 2) {
      throw new BadRequestException("Invalid role name");
    }
    if (input.permissionKeys !== undefined) {
      this.authz.assertCanGrantPermissions(actorSnap, input.permissionKeys);
      await this.authz.ensurePermissionCatalogSeeded();
    }
    return this.mutate(async (tx) => {
      const role = await tx.adminRole.findUnique({ where: { id: roleId } });
      if (!role || role.archivedAt) throw new NotFoundException();
      if (input.permissionKeys !== undefined) {
        const perms = await tx.adminPermission.findMany({
          where: { key: { in: input.permissionKeys } },
        });
        if (perms.length !== new Set(input.permissionKeys).size) {
          throw new BadRequestException("Unknown permission in set");
        }
        await tx.adminRolePermission.deleteMany({ where: { roleId } });
        await tx.adminRolePermission.createMany({
          data: perms.map((p) => ({ roleId, permissionId: p.id })),
        });
        await tx.adminMembership.updateMany({
          where: { roles: { some: { roleId } } },
          data: { permissionVersion: { increment: 1 } },
        });
      }
      const updated = await tx.adminRole.update({
        where: { id: roleId },
        data: {
          nameFa: input.nameFa?.trim(),
          description: input.description,
          updatedById: actor.id,
        },
        include: { permissions: { include: { permission: true } } },
      });
      await this.authz.writeAudit({
        actorUserId: actor.id,
        action: "roles.update",
        summary: `Updated role ${role.key}`,
        // Free-form descriptions and names are never copied into audit metadata.
        metadata: { roleId, fields: Object.keys(input), ...(input.permissionKeys !== undefined ? { permissionKeys: input.permissionKeys } : {}) },
      }, tx);
      return updated;
    });
  }

  async archiveRole(actor: Actor, roleId: string) {
    this.assertOwner(actor);
    return this.mutate(async (tx) => {
      const role = await tx.adminRole.findUnique({
        where: { id: roleId },
        include: { _count: { select: { members: true } } },
      });
      if (!role || role.archivedAt) throw new NotFoundException();
      if (role.isSystem) throw new BadRequestException("System roles cannot be archived");
      if (role._count.members > 0) {
        throw new BadRequestException("Remove all members before archiving role");
      }
      await tx.adminRole.update({
        where: { id: roleId },
        data: { archivedAt: new Date(), updatedById: actor.id },
      });
      await this.authz.writeAudit({
        actorUserId: actor.id,
        action: "roles.archive",
        summary: `Archived role ${role.key}`,
        metadata: { roleId },
      }, tx);
      return { ok: true };
    });
  }

  /**
   * Idempotent system role templates for staging/QA bootstrap.
   * Existing roles (even if edited) are left untouched — never restores grants.
   */
  async ensureDefaultTemplates(actor: Actor) {
    this.assertOwner(actor);
    await this.authz.ensurePermissionCatalogSeeded();
    const templates: Array<{
      key: string;
      nameFa: string;
      description: string;
      permissionKeys: string[];
    }> = [
      {
        key: "support_readonly",
        nameFa: "پشتیبانی (فقط‌خواندنی)",
        description: "مشاهده داشبورد، تیکت، مشتریان و سفارش — بدون پاسخ، مالی، انتشار یا VOD",
        permissionKeys: [
          "dashboard.read",
          "tickets.read",
          "customers.read",
          "orders.read",
          "courses.read",
          "articles.read",
        ],
      },
      {
        key: "support_agent",
        nameFa: "پشتیبان عملیاتی",
        description: "مشاهده و پاسخ تیکت + مدیریت وضعیت؛ بدون مالی و انتشار",
        permissionKeys: [
          "dashboard.read",
          "tickets.read",
          "tickets.reply",
          "tickets.manage",
          "customers.read",
          "customers.manage",
          "orders.read",
          "courses.read",
        ],
      },
      {
        key: "content_manager",
        nameFa: "مدیر محتوا",
        description: "ویرایش دوره و مقاله؛ انتشار جداگانه؛ بدون مالی و امنیت",
        permissionKeys: [
          "dashboard.read",
          "courses.read",
          "courses.write",
          "articles.read",
          "articles.write",
          "categories.read",
          "categories.manage",
          "topics.read",
          "topics.manage",
          "paths.read",
          "paths.manage",
          "cms.read",
          "cms.manage",
          "seo.read",
          "uploads.manage",
        ],
      },
      {
        key: "finance_manager",
        nameFa: "مدیر مالی",
        description: "سفارش، تراکنش، بازپرداخت وضعیت، تسویه؛ بدون تنظیمات امنیت",
        permissionKeys: [
          "dashboard.read",
          "orders.read",
          "orders.update",
          "orders.refund",
          "transactions.read",
          "finance.read",
          "settlements.read",
          "settlements.manage",
          "coupons.read",
          "payments.read",
          "instructor_finance.read",
          "instructor_withdrawals.manage",
          "analytics.read",
          "analytics.revenue.read",
          "customers.read",
        ],
      },
      {
        key: "video_ops",
        nameFa: "عملیات ویدیو",
        description: "VOD و SpotPlayer عملیاتی؛ بدون cutover/rollback/purge و امنیت",
        permissionKeys: [
          "dashboard.read",
          "vod.read",
          "vod.manage",
          "vod.retry",
          "vod.migration.read",
          "vod.migration.review",
          "spotplayer.read",
          "spotplayer.retry",
          "courses.read",
          "uploads.manage",
        ],
      },
    ];

    return this.mutate(async (tx) => {
      let created = 0;
      const skipped: string[] = [];
      for (const tpl of templates) {
        const existing = await tx.adminRole.findUnique({ where: { key: tpl.key } });
        if (existing) {
          skipped.push(tpl.key);
          continue;
        }
        const perms = await tx.adminPermission.findMany({
          where: { key: { in: tpl.permissionKeys } },
        });
        if (perms.length !== tpl.permissionKeys.length) {
          throw new BadRequestException(
            `Catalog incomplete for template ${tpl.key}; seed permissions first`,
          );
        }
        const role = await tx.adminRole.create({
          data: {
            key: tpl.key,
            nameFa: tpl.nameFa,
            description: tpl.description,
            isSystem: true,
            updatedById: actor.id,
            permissions: { create: perms.map((p) => ({ permissionId: p.id })) },
          },
        });
        await this.authz.writeAudit(
          {
            actorUserId: actor.id,
            action: "roles.seed",
            summary: `Created system template ${tpl.key}`,
            metadata: { roleId: role.id, permissionKeys: tpl.permissionKeys },
          },
          tx,
        );
        created += 1;
      }
      return { ok: true, created, skipped };
    });
  }
}
