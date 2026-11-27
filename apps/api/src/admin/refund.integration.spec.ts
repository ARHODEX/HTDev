import { entitlementForPrisma } from "../entitlement/test-entitlement";
import { afterAll, describe, expect, it, vi } from "vitest";
import { OrderStatus, saveProvisionedLicense, REFUND_LICENSE_REVIEW } from "@zharfa/database";
import { PrismaService } from "../prisma/prisma.service";
import { AuditService } from "./audit.service";
import { AdminService } from "./admin.service";
import { SpotPlayerService } from "../spotplayer/spotplayer.service";

describe("refund access boundaries (real database)", () => {
  const prisma = new PrismaService();
  const prefix = `refund_${Date.now()}`;
  let userId = "";
  let courseId = "";
  afterAll(async () => {
    if (userId) await prisma.user.delete({ where: { id: userId } });
    if (courseId) await prisma.course.delete({ where: { id: courseId } });
    await prisma.$disconnect();
  });
  it("revokes enrollment, hides refunded licenses, and prevents late provisioning from restoring access", async () => {
    const user = await prisma.user.create({ data: { username: prefix, usernameNormalized: prefix, email: `${prefix}@example.test`, displayName: "Test" } });
    userId = user.id;
    const course = await prisma.course.create({ data: { slug: prefix, title: "Test", offerKind: "PAID", publicationStatus: "PUBLISHED" } });
    courseId = course.id;
    const order = await prisma.order.create({ data: { userId, courseId, status: "PAID", listPriceToman: 100, amountToman: 100 } });
    await prisma.enrollment.create({ data: { userId, courseId } });
    const license = await prisma.spotPlayerLicense.create({ data: { userId, courseId, orderId: order.id, accessSource: "PAID_ORDER", status: "SUCCEEDED", licenseKey: "controlled-key", idempotencyKey: prefix } });
    const admin = new AdminService(prisma, { record: vi.fn() } as never, {} as never, { reverseForRefund: vi.fn() } as never, entitlementForPrisma(prisma), {} as never);
    vi.spyOn(admin, "getOrder").mockResolvedValue({} as never);
    await admin.updateOrderStatus(userId, order.id, OrderStatus.REFUNDED);
    expect(await prisma.enrollment.count({ where: { userId, courseId, revokedAt: null } })).toBe(0);
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("REFUNDED");
    const revoked = await prisma.spotPlayerLicense.findUniqueOrThrow({ where: { id: license.id } });
    expect(revoked.lastError).toBe(REFUND_LICENSE_REVIEW);
    expect(revoked.licenseKey).toBe("controlled-key"); // preserve operational evidence
    const late = await saveProvisionedLicense(prisma, license.id, { status: "SUCCEEDED", licenseKey: "late-provider-key", spotPlayerLicenseId: "provider-id", lastError: null });
    expect(late.status).toBe("FAILED");
    expect(late.lastError).toBe(REFUND_LICENSE_REVIEW);
    // Use the actual student query; external configuration is unrelated to this boundary.
    const service = Object.assign(Object.create(SpotPlayerService.prototype), { prisma });
    vi.spyOn(service, "getPublicConfig").mockResolvedValue({ integrationStatus: "DISABLED" });
    const access = await service.listMyAccess(userId);
    expect(access.items).toHaveLength(0);
  });
  it("preserves another paid entitlement then removes it after simultaneous remaining refunds", async () => {
    const orders = await Promise.all([1,2,3].map(() => prisma.order.create({ data: { userId, courseId, status: "PAID", listPriceToman: 100, amountToman: 100 } })));
    await prisma.enrollment.upsert({ where: { userId_courseId: { userId, courseId } }, create: { userId, courseId }, update: {revokedAt:null} });
    const admin = new AdminService(prisma, { record: vi.fn() } as never, {} as never, { reverseForRefund: vi.fn() } as never, entitlementForPrisma(prisma), {} as never);
    vi.spyOn(admin, "getOrder").mockResolvedValue({} as never);
    await admin.updateOrderStatus(userId, orders[0]!.id, OrderStatus.REFUNDED);
    expect(await prisma.enrollment.count({ where: { userId, courseId, revokedAt: null } })).toBe(1);
    await Promise.all(orders.slice(1).map(order => admin.updateOrderStatus(userId, order.id, OrderStatus.REFUNDED)));
    expect(await prisma.enrollment.count({ where: { userId, courseId, revokedAt: null } })).toBe(0);
  });
  it("preserves a pending payment during repeated manual cancellation attempts", async () => {
    const order = await prisma.order.create({ data: { userId, courseId, status: "AWAITING_GATEWAY", listPriceToman: 100, amountToman: 100 } });
    await prisma.paymentTransaction.create({ data: {
      orderId: order.id, provider: "ZARINPAL", status: "CREATED", amountToman: 100, idempotencyKey: order.id,
    } });
    const admin = new AdminService(prisma, new AuditService(prisma), {} as never, {} as never, entitlementForPrisma(prisma), {} as never);
    expect(await admin.getOrder(order.id)).toMatchObject({paymentUnderReview: true, allowedNextStatuses: []});
    await Promise.all([OrderStatus.CANCELED, OrderStatus.PAID].map(status =>
      expect(admin.updateOrderStatus(userId, order.id, status)).rejects.toMatchObject({status: 409})));
    expect((await prisma.order.findUniqueOrThrow({where: {id: order.id}})).status).toBe("AWAITING_GATEWAY");
  });
});
