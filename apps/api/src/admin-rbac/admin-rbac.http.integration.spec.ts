/** Real Nest HTTP + PostgreSQL/session tests. No payment or media provider is called. */
import "reflect-metadata";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Controller, Get, UseGuards, ValidationPipe, type INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { PrismaClient, UserRole, type User } from "@zharfa/database";
import { PrismaService } from "../prisma/prisma.service";
import { AuthGuard } from "../identity/auth.guard";
import { SessionService } from "../identity/session.service";
import { AdminAuthorizationService } from "./admin-authorization.service";
import { AdminRolesService } from "./admin-roles.service";
import { AdminStaffService } from "./admin-staff.service";
import { AdminRolesController } from "./admin-roles.controller";
import { AdminStaffController } from "./admin-staff.controller";
import { AdminMeController } from "./admin-me.controller";
import { OwnerGuard } from "./owner.guard";
import { AdminController } from "../admin/admin.controller";
import { AdminService } from "../admin/admin.service";
import { AuditService } from "../admin/audit.service";
import { AnalyticsService } from "../admin/analytics.service";
import { CommerceService } from "../commerce/commerce.service";
import { CourseEntitlementService } from "../entitlement/course-entitlement.service";
import { InstructorAdminController } from "../instructor/instructor-admin.controller";
import { InstructorAdminService } from "../instructor/instructor-admin.service";
import { InstructorFinanceService } from "../instructor/instructor-finance.service";
import { SpotPlayerController } from "../spotplayer/spotplayer.controller";
import { SpotPlayerService } from "../spotplayer/spotplayer.service";
import { VodMigrationController } from "../vod/migration/vod-migration.controller";
import { VodMigrationService } from "../vod/migration/vod-migration.service";
import { VodOpsController } from "../vod/ops/vod-ops.controller";
import { TicketsController } from "../tickets/tickets.controller";
import { TicketsService } from "../tickets/tickets.service";
import { VodOpsService } from "../vod/ops/vod-ops.service";

const run = process.env.WAVE11_RBAC_INTEGRATION === "1";
const ISOLATED_RBAC_DB = /^\/zharfa_wave1[1234]_test(?:_[a-z0-9_]+)?$/;
if (run) {
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (!['127.0.0.1', 'localhost'].includes(url.hostname) ||
      !ISOLATED_RBAC_DB.test(url.pathname)) {
    throw new Error("RBAC HTTP tests require an explicitly isolated local zharfa_wave11/12/13_test database");
  }
}
@Controller("admin/rbac-test-unclassified")
@UseGuards(OwnerGuard)
class UnclassifiedController {
  @Get() read() { return { ok: true }; }
}

describe.skipIf(!run)("Wave 11 actual HTTP authorization and persisted mutations", () => {
  const prisma = new PrismaClient();
  const authz = new AdminAuthorizationService(prisma as never);
  const roles = new AdminRolesService(prisma as never, authz);
  const staff = new AdminStaffService(prisma as never, authz);
  const sessions = new SessionService(prisma as never);
  const audit = new AuditService(prisma as never);
  const finance = new InstructorFinanceService(prisma as never);
  const entitlement = new CourseEntitlementService(prisma as never);
  const spot = {
    queueAfterPaidOrder: vi.fn(async () => undefined),
    retryLicense: vi.fn(async () => ({ ok: true })),
    getPublicConfig: vi.fn(async () => ({ enabled: false })),
    adminListLicenses: vi.fn(async () => ({ items: [] })),
    updateSettings: vi.fn(async () => ({ ok: true })),
  };
  const migration = {
    inventory: vi.fn(async () => ({ items: [] })),
    reviewAsset: vi.fn(async () => ({ ok: true })),
    cutover: vi.fn(async () => ({ ok: true })),
    rollback: vi.fn(async () => ({ ok: true })),
  };
  const ops = { purgeRetention: vi.fn(async () => ({ deleted: 0 })) };
  const admin = new AdminService(prisma as never, audit, spot as never, finance, entitlement,
    { sendSms: vi.fn(async () => undefined) } as never);
  const prefix = `w11http_${Date.now().toString(36)}`;
  const people: Record<string, { user: User; token: string; membershipId?: string; roleId?: string }> = {};
  let app: INestApplication;
  let courseId: string;
  let paidOrderId: string;
  let withdrawalId: string;
  const oldFlag = process.env.ADMIN_RBAC_V1;

  async function principal(name: string, permissions?: string[], identityRole: UserRole = UserRole.STUDENT) {
    const user = await prisma.user.create({ data: {
      username: `${prefix}_${name}`, usernameNormalized: `${prefix}_${name}`,
      email: `${prefix}_${name}@test.local`, displayName: name, role: identityRole,
    }});
    const session = await sessions.createSession({ userId: user.id });
    const result: typeof people[string] = { user, token: session.rawToken };
    if (permissions) {
      const role = await roles.createRole(people.owner!.user, {
        key: `${prefix}_${name}`, nameFa: `Test ${name}`, permissionKeys: permissions,
      });
      const membership = await staff.create(people.owner!.user, { userId: user.id, roleIds: [role.id] });
      result.membershipId = membership.id;
      result.roleId = role.id;
    }
    people[name] = result;
    return result;
  }
  function get(name: string, path: string) {
    return request(app.getHttpServer()).get(path).set("Authorization", `Bearer ${people[name]!.token}`);
  }
  function patch(name: string, path: string, body: object) {
    return request(app.getHttpServer()).patch(path).set("Authorization", `Bearer ${people[name]!.token}`).send(body);
  }
  function post(name: string, path: string, body: object = {}) {
    return request(app.getHttpServer()).post(path).set("Authorization", `Bearer ${people[name]!.token}`).send(body);
  }

  beforeAll(async () => {
    process.env.ADMIN_RBAC_V1 = "true";
    process.env.ADMIN_REFUND_REVOKE_V1 = "true";
    await authz.ensurePermissionCatalogSeeded();
    await principal("owner", undefined, UserRole.OWNER);
    await principal("student");
    await principal("instructor", undefined, UserRole.INSTRUCTOR);
    await principal("empty", []);
    await principal("readonly", ["courses.read", "orders.read", "dashboard.read", "analytics.read"]);
    await principal("finance", ["orders.read", "orders.refund", "transactions.read", "instructor_finance.read", "instructor_withdrawals.manage"]);
    await principal("content", ["courses.read", "courses.write", "articles.read", "articles.write"]);
    await principal("publisher", ["courses.write", "courses.publish", "articles.write", "articles.publish"]);
    await principal("support", ["customers.read", "customers.manage", "tickets.read", "tickets.reply", "tickets.manage", "orders.read"]);
    await principal("updater", ["orders.update"]);
    await principal("escalator", ["staff.manage", "roles.manage", "vod.retention.purge"]);
    await principal("reviewer", ["vod.migration.read", "vod.migration.review", "spotplayer.read"]);
    await principal("operator", ["vod.migration.cutover", "vod.migration.rollback", "spotplayer.retry", "spotplayer.reconcile"]);
    await principal("revocable", ["courses.read"]);
    const course = await prisma.course.create({ data: {
      title: "RBAC paid fixture", slug: `${prefix}_paid`, priceToman: 100000,
      offerKind: "PAID", publicationStatus: "PUBLISHED", publishedAt: new Date(),
    }});
    courseId = course.id;
    const order = await prisma.order.create({ data: {
      userId: people.student!.user.id, courseId, status: "PAID", paidAt: new Date(),
      amountToman: 100000, listPriceToman: 100000,
    }});
    paidOrderId = order.id;
    await prisma.enrollment.create({ data: {
      userId: people.student!.user.id, courseId, accessSource: "PAID_ORDER", sourceOrderId: order.id,
    }});
    const profile = await prisma.instructorProfile.create({ data: {
      userId: people.instructor!.user.id, publicName: "RBAC Instructor",
    }});
    const bank = await prisma.instructorBankAccount.create({ data: {
      instructorProfileId: profile.id, accountHolderName: "Fixture", bankName: "Fixture Bank", cardLast4: "1234",
    }});
    const withdrawal = await prisma.instructorWithdrawal.create({ data: {
      instructorProfileId: profile.id, bankAccountId: bank.id, amountToman: 100000,
    }});
    withdrawalId = withdrawal.id;
    const module = await Test.createTestingModule({
      controllers: [AdminController, AdminMeController, AdminRolesController, AdminStaffController,
        InstructorAdminController, TicketsController, SpotPlayerController, VodMigrationController, VodOpsController, UnclassifiedController],
      providers: [OwnerGuard, AuthGuard,
        { provide: PrismaService, useValue: prisma },
        { provide: SessionService, useValue: sessions },
        { provide: AdminAuthorizationService, useValue: authz },
        { provide: AdminRolesService, useValue: roles },
        { provide: AdminStaffService, useValue: staff },
        { provide: AdminService, useValue: admin },
        { provide: AuditService, useValue: audit },
        { provide: AnalyticsService, useValue: new AnalyticsService(prisma as never) },
        { provide: CommerceService, useValue: {} },
        { provide: InstructorFinanceService, useValue: finance },
        { provide: InstructorAdminService, useValue: new InstructorAdminService(prisma as never, finance, audit) },
        { provide: SpotPlayerService, useValue: spot },
        { provide: VodMigrationService, useValue: migration },
        { provide: VodOpsService, useValue: ops },
        { provide: TicketsService, useValue: new TicketsService(prisma as never, {} as never, {} as never, undefined, authz) },
      ],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
  });
  beforeEach(() => { process.env.ADMIN_RBAC_V1 = "true"; });
  afterAll(async () => {
    if (app) await app.close();
    await prisma.$disconnect();
    if (oldFlag === undefined) delete process.env.ADMIN_RBAC_V1;
    else process.env.ADMIN_RBAC_V1 = oldFlag;
  });

  it.each([undefined, "false", "true"])("OWNER retains access with flag %s without membership", async flag => {
    if (flag === undefined) delete process.env.ADMIN_RBAC_V1; else process.env.ADMIN_RBAC_V1 = flag;
    const result = await get("owner", "/admin/me/permissions").expect(200);
    expect(result.body.isOwner).toBe(true);
    expect(result.body.permissions).toContain("orders.refund");
    await get("owner", "/admin/courses").expect(200);
  });
  it.each(["student", "instructor", "empty", "readonly"])("flag-off denies %s", async name => {
    process.env.ADMIN_RBAC_V1 = "false";
    await get(name, "/admin/me/permissions").expect(404);
  });
  it.each(["student", "instructor"])("identity %s alone does not grant admin", async name => {
    await get(name, "/admin/courses").expect(404);
  });
  it("anonymous direct API is hidden", async () => {
    await request(app.getHttpServer()).get("/admin/courses").expect(404);
  });
  it("active membership without permissions can read self but not data", async () => {
    await get("empty", "/admin/me/permissions").expect(200);
    await get("empty", "/admin/courses").expect(403);
  });
  it.each(["readonly", "finance", "content", "support"])("%s role stays within its domain", async name => {
    const allowed = { readonly: "/admin/courses", finance: "/admin/transactions", content: "/admin/articles", support: "/admin/customers" };
    const denied = { readonly: "/admin/staff", finance: "/admin/articles", content: "/admin/transactions", support: "/admin/analytics/revenue" };
    await get(name, allowed[name as keyof typeof allowed]).expect(200);
    await get(name, denied[name as keyof typeof denied]).expect(403);
  });
  it("unknown guarded endpoint fails closed for staff", async () => {
    const response = await get("readonly", "/admin/rbac-test-unclassified").expect(403);
    expect(response.body.code).toBe("ADMIN_ENDPOINT_UNCLASSIFIED");
    await get("owner", "/admin/rbac-test-unclassified").expect(200);
  });
  it("read-only and orders.update cannot refund; DB remains PAID", async () => {
    for (const name of ["readonly", "updater"]) {
      await patch(name, `/admin/orders/${paidOrderId}`, { status: "REFUNDED" }).expect(403);
    }
    expect((await prisma.order.findUniqueOrThrow({ where: { id: paidOrderId } })).status).toBe("PAID");
  });
  it("orders.refund alone persists decision and Wave A entitlement revocation", async () => {
    await patch("finance", `/admin/orders/${paidOrderId}`, { status: "REFUNDED" }).expect(200);
    const order = await prisma.order.findUniqueOrThrow({ where: { id: paidOrderId } });
    expect(order.status).toBe("REFUNDED");
    expect(order.adminRefundDecidedByUserId).toBe(people.finance!.user.id);
    const enrollment = await prisma.enrollment.findUniqueOrThrow({ where: { userId_courseId: { userId: people.student!.user.id, courseId } } });
    expect(enrollment.revokedAt).not.toBeNull();
    expect(await prisma.refundAccessEvent.count({ where: { orderId: paidOrderId } })).toBeGreaterThan(0);
  });
  it("manual PAID is OWNER-only even for orders.update", async () => {
    const order = await prisma.order.create({ data: {
      userId: people.student!.user.id, courseId, amountToman: 100000, listPriceToman: 100000,
    }});
    await patch("updater", `/admin/orders/${order.id}`, { status: "PAID" }).expect(403);
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("PENDING");
    await patch("owner", `/admin/orders/${order.id}`, { status: "PAID" }).expect(200);
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("PAID");
  });
  it("write-only content can create drafts but cannot publish courses", async () => {
    const body = { slug: `${prefix}_draft`, title: "Course draft", offerKind: "FREE", priceToman: 0 };
    const created = await post("content", "/admin/courses", body).expect(201);
    expect((await prisma.course.findUniqueOrThrow({ where: { id: created.body.id } })).publicationStatus).toBe("DRAFT");
    await patch("content", `/admin/courses/${created.body.id}`, { ...body, publicationStatus: "PUBLISHED" }).expect(403);
    await patch("publisher", `/admin/courses/${created.body.id}`, { ...body, publicationStatus: "PUBLISHED" }).expect(200);
    const published = await prisma.course.findUniqueOrThrow({ where: { id: created.body.id } });
    expect(published.publicationStatus).toBe("PUBLISHED");
    await patch("content", `/admin/courses/${created.body.id}`, { ...body, title: "Still published" }).expect(200);
    const edited = await prisma.course.findUniqueOrThrow({ where: { id: created.body.id } });
    expect(edited.publicationStatus).toBe("PUBLISHED");
    expect(edited.publishedAt).toEqual(published.publishedAt);
  });
  it("article write and publication are independent with persisted assertions", async () => {
    const body = { slug: `${prefix}_article`, title: "Article draft", body: "A meaningful article body longer than twenty characters." };
    const created = await post("content", "/admin/articles", body).expect(201);
    await patch("content", `/admin/articles/${created.body.id}`, { ...body, published: true }).expect(403);
    expect((await prisma.article.findUniqueOrThrow({ where: { id: created.body.id } })).published).toBe(false);
    await patch("publisher", `/admin/articles/${created.body.id}`, { ...body, published: true }).expect(200);
    await patch("content", `/admin/articles/${created.body.id}`, body).expect(200);
    expect((await prisma.article.findUniqueOrThrow({ where: { id: created.body.id } })).published).toBe(true);
  });
  it("withdrawal mutations require sensitive permission and persist actor", async () => {
    await post("support", `/admin/instructors/withdrawals/${withdrawalId}/approve`).expect(403);
    expect((await prisma.instructorWithdrawal.findUniqueOrThrow({ where: { id: withdrawalId } })).status).toBe("PENDING");
    await post("finance", `/admin/instructors/withdrawals/${withdrawalId}/approve`).expect(201);
    const row = await prisma.instructorWithdrawal.findUniqueOrThrow({ where: { id: withdrawalId } });
    expect(row.status).toBe("APPROVED");
    expect(row.reviewedByUserId).toBe(people.finance!.user.id);
  });
  it("SpotPlayer read does not permit retry; retry does not permit settings", async () => {
    spot.retryLicense.mockClear();
    await post("reviewer", "/spotplayer/admin/licenses/fixture/retry").expect(403);
    expect(spot.retryLicense).not.toHaveBeenCalled();
    await post("operator", "/spotplayer/admin/licenses/fixture/retry").expect(201);
    await patch("operator", "/spotplayer/admin/config", {}).expect(403);
  });
  it.each(["cutover", "rollback"])("migration review cannot %s", async operation => {
    const body = operation === "cutover" ? { confirm: true, videoAssetId: "fixture_asset" } : { confirm: true };
    migration[operation as "cutover" | "rollback"].mockClear();
    await post("reviewer", `/admin/vod-migration/lessons/fixture/${operation}`, body).expect(403);
    expect(migration[operation as "cutover" | "rollback"]).not.toHaveBeenCalled();
    await post("operator", `/admin/vod-migration/lessons/fixture/${operation}`, body).expect(201);
  });
  it("retention purge is OWNER-only even when staff is granted its key", async () => {
    await post("escalator", "/admin/vod-ops/retention/purge").expect(403);
    expect(ops.purgeRetention).not.toHaveBeenCalled();
  });
  it("customer management cannot promote self or take over OWNER", async () => {
    await patch("support", `/admin/customers/${people.support!.user.id}`, { role: "OWNER" }).expect(403);
    await patch("support", `/admin/customers/${people.owner!.user.id}`, { phone: "09121112233" }).expect(403);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: people.support!.user.id } })).role).toBe("STUDENT");
    expect((await prisma.user.findUniqueOrThrow({ where: { id: people.owner!.user.id } })).phone).toBeNull();
  });
  it("ordinary customer administration cannot demote protected OWNER", async () => {
    await patch("owner", `/admin/customers/${people.owner!.user.id}`, { role: "STUDENT" }).expect(403);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: people.owner!.user.id } })).role).toBe("OWNER");
  });
  it("staff.manage and roles.manage cannot bypass OWNER-only mutations", async () => {
    await post("escalator", "/admin/roles/seed-templates").expect(403);
    await post("escalator", "/admin/roles", { key: `${prefix}_attack`, nameFa: "Attack", permissionKeys: ["orders.refund"] }).expect(403);
    await patch("escalator", `/admin/staff/${people.escalator!.membershipId}`, { roleIds: [people.finance!.roleId] }).expect(403);
    expect(await prisma.adminRole.count({ where: { key: `${prefix}_attack` } })).toBe(0);
  });
  it("role changes and membership deactivation affect same existing session next request", async () => {
    await get("revocable", "/admin/courses").expect(200);
    const before = await get("revocable", "/admin/me/permissions").expect(200);
    await patch("owner", `/admin/roles/${people.revocable!.roleId}`, { permissionKeys: [] }).expect(200);
    await get("revocable", "/admin/courses").expect(403);
    const after = await get("revocable", "/admin/me/permissions").expect(200);
    expect(after.body.permissionVersion).toBeGreaterThan(before.body.permissionVersion);
    await patch("owner", `/admin/staff/${people.revocable!.membershipId}`, { status: "DISABLED" }).expect(200);
    await get("revocable", "/admin/me/permissions").expect(404);
    expect((await sessions.findValidSession(people.revocable!.token))?.user.id).toBe(people.revocable!.user.id);
  });

  it("support can reply and transition another user's ticket through admin routes", async () => {
    const ticket = await prisma.ticket.create({ data: {
      userId: people.student!.user.id, subject: "Support fixture", description: "A support fixture description",
    }});
    await get("content", `/tickets/admin/${ticket.id}`).expect(403);
    await get("support", `/tickets/admin/${ticket.id}`).expect(200);
    await post("support", `/tickets/admin/${ticket.id}/reply`, { body: "Support reply" }).expect(201);
    expect(await prisma.ticketMessage.count({ where: { ticketId: ticket.id, authorId: people.support!.user.id } })).toBe(1);
    await patch("support", `/tickets/admin/${ticket.id}/status`, { status: "RESOLVED" }).expect(200);
    expect((await prisma.ticket.findUniqueOrThrow({ where: { id: ticket.id } })).status).toBe("RESOLVED");
  });
  it("dashboard and course analytics redact revenue without its independent permission", async () => {
    const dashboard = await get("readonly", "/admin/analytics/dashboard").expect(200);
    expect(dashboard.body.summary.revenueToman).toBeNull();
    expect(dashboard.body.series.revenueByDay).toEqual([]);
    const courses = await get("readonly", "/admin/analytics/courses").expect(200);
    expect(courses.body.summary.revenueToman).toBeNull();
    expect(courses.body.items.every((row: { revenueToman: unknown }) => row.revenueToman === null)).toBe(true);
    const owner = await get("owner", "/admin/analytics/dashboard").expect(200);
    expect(owner.body.summary.revenueToman).not.toBeNull();
  });
  it("nav badges contain only permitted domains", async () => {
    const empty = await get("empty", "/admin/nav-badges").expect(200);
    expect(empty.body.badges).toEqual({});
    const support = await get("support", "/admin/nav-badges").expect(200);
    const allowedBadgeKeys = [
      "/admin/tickets",
      "/admin/orders",
      "/admin/spotplayer",
      "/admin/security",
      "/admin/instructor-sessions",
      "/admin/settlements",
      "/admin/vod-ops",
      "/admin/vod-ops/assets",
    ];
    expect(
      Object.keys(support.body.badges).every((key) =>
        allowedBadgeKeys.includes(key),
      ),
    ).toBe(true);
  });
  it("role permission/version changes roll back when audit persistence fails", async () => {
    const member = people.readonly!;
    const before = await authz.resolveSnapshot(member.user);
    const failAudit = vi.spyOn(authz, "writeAudit").mockRejectedValueOnce(new Error("injected audit failure"));
    try {
      await expect(roles.updateRole(people.owner!.user, member.roleId!, { permissionKeys: ["orders.refund"] })).rejects.toThrow("injected audit failure");
    } finally { failAudit.mockRestore(); }
    expect(await authz.resolveSnapshot(member.user)).toEqual(before);
  });
  it("membership role/status changes roll back when audit persistence fails", async () => {
    const member = people.readonly!;
    const before = await authz.resolveSnapshot(member.user);
    const failAudit = vi.spyOn(authz, "writeAudit").mockRejectedValueOnce(new Error("injected audit failure"));
    try {
      await expect(staff.update(people.owner!.user, member.membershipId!, {
        status: "DISABLED", roleIds: [people.finance!.roleId!],
      })).rejects.toThrow("injected audit failure");
    } finally { failAudit.mockRestore(); }
    expect(await authz.resolveSnapshot(member.user)).toEqual(before);
  });

  it("RBAC mutation audits persist without submitted secrets", async () => {
    await patch("owner", `/admin/staff/${people.empty!.membershipId}`, { notes: "Bearer TEST_PRIVATE_SECRET" }).expect(200);
    const rows = await prisma.adminAuthzAudit.findMany({ where: { actorUserId: people.owner!.user.id } });
    expect(rows.length).toBeGreaterThan(0);
    expect(JSON.stringify(rows)).not.toContain("TEST_PRIVATE_SECRET");
    await get("owner", "/admin/staff/audit").expect(200);
    await get("owner", "/admin/roles/audit").expect(200);
  });
});
