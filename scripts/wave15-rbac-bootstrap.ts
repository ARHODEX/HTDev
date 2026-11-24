/**
 * Wave 15 — idempotent local QA bootstrap for RBAC (release-candidate rehearsal).
 *
 * DATABASE_URL=.../zharfa_wave15_test?schema=public pnpm exec tsx scripts/wave15-rbac-bootstrap.ts
 *
 * Does NOT flip ADMIN_RBAC_V1. Does NOT promote anyone to OWNER.
 */
import {
  AdminMembershipStatus,
  PrismaClient,
  UserRole,
} from "@prisma/client";
import { ADMIN_PERMISSION_CATALOG } from "../apps/api/src/admin-rbac/permission-catalog";

const prisma = new PrismaClient();

const STAFF_FIXTURES = [
  {
    phone: "09120001001",
    email: "w13-content@zharfa.local",
    username: "w13content",
    displayName: "W13 Content Manager",
    roleKey: "content_manager" as string | null,
  },
  {
    phone: "09120001002",
    email: "w13-finance@zharfa.local",
    username: "w13finance",
    displayName: "W13 Finance Manager",
    roleKey: "finance_manager",
  },
  {
    phone: "09120001003",
    email: "w13-support@zharfa.local",
    username: "w13support",
    displayName: "W13 Support Agent",
    roleKey: "support_agent",
  },
  {
    phone: "09120001004",
    email: "w13-video@zharfa.local",
    username: "w13video",
    displayName: "W13 Video Ops",
    roleKey: "video_ops",
  },
  {
    phone: "09120001005",
    email: "w13-empty@zharfa.local",
    username: "w13empty",
    displayName: "W13 Staff Empty",
    roleKey: null,
  },
];

const TEMPLATES: Array<{
  key: string;
  nameFa: string;
  description: string;
  keys: string[];
}> = [
  {
    key: "support_readonly",
    nameFa: "پشتیبانی (فقط‌خواندنی)",
    description: "مشاهده داشبورد، تیکت، مشتریان و سفارش",
    keys: [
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
    description: "تیکت و مشتری عملیاتی",
    keys: [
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
    description: "ویرایش محتوا بدون انتشار الزامی",
    keys: [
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
    description: "مالی و بازپرداخت وضعیت",
    keys: [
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
    description: "VOD عملیاتی بدون cutover/purge",
    keys: [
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

async function main() {
  const url = process.env.DATABASE_URL ?? "";
  if (
    !/zharfa_wave15_test/.test(url) &&
    process.env.WAVE15_BOOTSTRAP_FORCE !== "1"
  ) {
    throw new Error(
      "Refusing bootstrap: set DATABASE_URL to zharfa_wave15_test (or WAVE15_BOOTSTRAP_FORCE=1)",
    );
  }

  const owner = await prisma.user.upsert({
    where: { email: "admin@zharfa.local" },
    create: {
      email: "admin@zharfa.local",
      phone: "09120000000",
      username: "admin",
      usernameNormalized: "admin",
      displayName: "مالک DXCode",
      role: UserRole.OWNER,
      phoneVerifiedAt: new Date(),
    },
    update: { role: UserRole.OWNER, phone: "09120000000" },
  });

  let catalogRows = 0;
  for (const def of ADMIN_PERMISSION_CATALOG) {
    await prisma.adminPermission.upsert({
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
    catalogRows += 1;
  }

  let templatesCreated = 0;
  for (const tpl of TEMPLATES) {
    const existing = await prisma.adminRole.findUnique({ where: { key: tpl.key } });
    if (existing) continue;
    const perms = await prisma.adminPermission.findMany({
      where: { key: { in: tpl.keys } },
    });
    if (perms.length !== tpl.keys.length) {
      throw new Error(`Incomplete catalog for ${tpl.key}`);
    }
    await prisma.adminRole.create({
      data: {
        key: tpl.key,
        nameFa: tpl.nameFa,
        description: tpl.description,
        isSystem: true,
        updatedById: owner.id,
        permissions: { create: perms.map((p) => ({ permissionId: p.id })) },
      },
    });
    templatesCreated += 1;
  }

  let membershipsCreated = 0;
  for (const f of STAFF_FIXTURES) {
    const user = await prisma.user.upsert({
      where: { email: f.email },
      create: {
        email: f.email,
        phone: f.phone,
        username: f.username,
        usernameNormalized: f.username,
        displayName: f.displayName,
        role: UserRole.STUDENT,
        phoneVerifiedAt: new Date(),
      },
      update: {
        phone: f.phone,
        displayName: f.displayName,
        role: UserRole.STUDENT,
      },
    });
    if (user.role === UserRole.OWNER) {
      throw new Error(`Refusing staff fixture that is OWNER: ${f.email}`);
    }
    const existing = await prisma.adminMembership.findUnique({
      where: { userId: user.id },
    });
    if (existing) continue;
    const roleIds: string[] = [];
    if (f.roleKey) {
      const role = await prisma.adminRole.findUniqueOrThrow({
        where: { key: f.roleKey },
      });
      roleIds.push(role.id);
    }
    await prisma.adminMembership.create({
      data: {
        userId: user.id,
        status: AdminMembershipStatus.ACTIVE,
        notes: "Wave 13 QA fixture",
        roles: {
          create: roleIds.map((roleId) => ({
            roleId,
            assignedById: owner.id,
          })),
        },
      },
    });
    membershipsCreated += 1;
  }

  const extraOwners = await prisma.user.count({
    where: { role: UserRole.OWNER, email: { not: "admin@zharfa.local" } },
  });
  if (extraOwners > 0) {
    throw new Error("Unexpected extra OWNER accounts detected");
  }

  console.log(
    JSON.stringify({
      ok: true,
      ownerPhone: "09120000000",
      catalogRows,
      templatesCreated,
      membershipsCreated,
      staffPhones: STAFF_FIXTURES.map((f) => ({
        role: f.roleKey ?? "empty",
        phone: f.phone,
      })),
      note: "ADMIN_RBAC_V1 not changed. Enable only after OWNER login verified.",
    }),
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
