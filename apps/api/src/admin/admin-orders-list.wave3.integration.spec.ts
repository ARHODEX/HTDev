/**
 * Wave 3 — orders list pagination/filter on isolated DB only.
 * DATABASE_URL must include zharfa_wave3_test (or zharfa_wave_a_test).
 */
import {
  CourseOfferKind,
  CoursePublicationStatus,
  OrderStatus,
  PaymentProvider,
  PaymentTransactionStatus,
  PrismaClient,
  UserRole,
} from "@zharfa/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AdminService } from "./admin.service";

const url = process.env.DATABASE_URL ?? "";
const isolated =
  /zharfa_wave3_test|zharfa_wave_a_test/.test(url);

describe.skipIf(!isolated)("Wave 3 admin listOrders (isolated DB)", () => {
  const prisma = new PrismaClient();
  const admin = new AdminService(
    prisma as never,
    { list: async () => ({ items: [], page: 1, pageSize: 30, total: 0, totalPages: 1 }), record: async () => ({}) } as never,
    {} as never,
    {} as never,
    {
      evaluateAccess: async () => ({
        entitled: false,
        reason: "test",
        remainingPaidOrderIds: [],
        enrollment: null,
        spotPlayer: null,
      }),
    } as never,
    { sendSms: async () => undefined } as never,
  );

  const prefix = `w3_${Date.now().toString(36)}_`;
  let userId = "";
  let courseId = "";
  const orderIds: string[] = [];

  beforeAll(async () => {
    const user = await prisma.user.create({
      data: {
        username: `${prefix}u`,
        usernameNormalized: `${prefix}u`,
        email: `${prefix}u@example.com`,
        displayName: "W3 User",
        role: UserRole.STUDENT,
      },
    });
    userId = user.id;
    const course = await prisma.course.create({
      data: {
        slug: `${prefix}c`,
        title: "Wave3 Course",
        publicationStatus: CoursePublicationStatus.PUBLISHED,
        offerKind: CourseOfferKind.PAID,
        priceToman: 50_000,
        publishedAt: new Date(),
      },
    });
    courseId = course.id;

    for (let i = 0; i < 3; i++) {
      const o = await prisma.order.create({
        data: {
          userId,
          courseId,
          listPriceToman: 50_000,
          amountToman: 50_000 - i * 1000,
          status: i === 2 ? OrderStatus.REFUNDED : OrderStatus.PAID,
          paymentProvider: PaymentProvider.ZARINPAL,
          paidAt: new Date(),
        },
      });
      orderIds.push(o.id);
      await prisma.paymentTransaction.create({
        data: {
          orderId: o.id,
          provider: PaymentProvider.ZARINPAL,
          status: PaymentTransactionStatus.VERIFIED,
          amountToman: 50_000 - i * 1000,
          gatewayAuthority: `${prefix}a${i}`,
          gatewayRefId: `${prefix}r${i}`,
          idempotencyKey: `${prefix}tx${i}`,
          verifiedAt: new Date(),
        },
      });
    }
  });

  afterAll(async () => {
    await prisma.paymentTransaction.deleteMany({
      where: { orderId: { in: orderIds } },
    });
    await prisma.order.deleteMany({ where: { id: { in: orderIds } } });
    await prisma.course.delete({ where: { id: courseId } }).catch(() => undefined);
    await prisma.user.delete({ where: { id: userId } }).catch(() => undefined);
    await prisma.$disconnect();
  });

  it("paginates and filters by status", async () => {
    const page1 = await admin.listOrders({ page: 1, pageSize: 2, q: prefix });
    expect(page1.items.length).toBe(2);
    expect(page1.total).toBeGreaterThanOrEqual(3);
    expect(page1.totalPages).toBeGreaterThanOrEqual(2);

    const refunded = await admin.listOrders({
      status: "REFUNDED",
      q: prefix,
      page: 1,
      pageSize: 10,
    });
    expect(refunded.items.every((o) => o.status === "REFUNDED")).toBe(true);
    expect(refunded.items[0]?.financialRefundConfirmed).toBe(false);
  });

  it("sorts by amountToman asc", async () => {
    const sorted = await admin.listOrders({
      q: prefix,
      sortBy: "amountToman",
      sortDir: "asc",
      page: 1,
      pageSize: 10,
    });
    const amounts = sorted.items.map((o) => o.amountToman);
    expect(amounts).toEqual([...amounts].sort((a, b) => a - b));
  });

  it("lists transactions with order join", async () => {
    const txs = await admin.listTransactions({
      q: prefix,
      page: 1,
      pageSize: 10,
    });
    expect(txs.total).toBeGreaterThanOrEqual(3);
    expect(txs.items[0]?.order.user.email).toContain(prefix);
    expect(txs.items.every((t) => t.gatewayRefId)).toBe(true);
  });
});
