import {
  describe,
  expect,
  it,
  vi,
  beforeAll,
  afterAll,
} from "vitest";

import {
  PrismaClient,
  CourseOfferKind,
  CoursePublicationStatus,
  OrderStatus,
  PaymentProvider,
  PaymentTransactionStatus,
  UserRole,
} from "@zharfa/database";

import { CommerceService } from "./commerce.service";
import { CourseEntitlementService } from
  "../entitlement/course-entitlement.service";

describe("Payment concurrency security", () => {
  const url = process.env.DATABASE_URL ?? "";

  if (
    !/^postgresql:\/\/security_test:[a-f0-9]+@127\.0\.0\.1:\d+\/zharfa_wave_a_test\?schema=public$/.test(url)
  ) {
    it.skip("Requires explicitly isolated security database", () => {});
    return;
  }

  const prisma = new PrismaClient();
  const prefix = `paysec_${Date.now()}_`;

  let userId = "";
  let courseId = "";
  let orderId = "";
  let transactionId = "";

  const authority = `${prefix}authority`;

  const verifyPayment = vi.fn().mockResolvedValue({
    ok: true,
    refId: `${prefix}ref`,
    alreadyVerified: false,
    raw: { verified: true },
  });

  const emit = vi.fn().mockResolvedValue(undefined);
  const credit = vi.fn().mockResolvedValue(undefined);
  const queue = vi.fn().mockResolvedValue(undefined);

  const service = Object.assign(
    Object.create(CommerceService.prototype),
    {
      prisma,
      gateways: {
        getAdapter: () => ({ verifyPayment }),
      },
      courseEntitlement:
        new CourseEntitlementService(prisma as never),
      notifications: { emit },
      instructorFinance: {
        creditFromPaidOrder: credit,
      },
      spotplayer: {
        queueAfterPaidOrder: queue,
      },
    },
  ) as CommerceService;

  beforeAll(async () => {
    const user = await prisma.user.create({
      data: {
        username: `${prefix}student`,
        usernameNormalized: `${prefix}student`,
        email: `${prefix}student@example.com`,
        displayName: "Payment Security Test",
        role: UserRole.STUDENT,
      },
    });

    userId = user.id;

    const course = await prisma.course.create({
      data: {
        slug: `${prefix}course`,
        title: "Payment Security Course",
        publicationStatus: CoursePublicationStatus.PUBLISHED,
        offerKind: CourseOfferKind.PAID,
        priceToman: 10000,
        publishedAt: new Date(),
      },
    });

    courseId = course.id;

    const order = await prisma.order.create({
      data: {
        userId,
        courseId,
        listPriceToman: 10000,
        amountToman: 10000,
        status: OrderStatus.AWAITING_GATEWAY,
        paymentProvider: PaymentProvider.ZARINPAL,
      },
    });

    orderId = order.id;

    const tx = await prisma.paymentTransaction.create({
      data: {
        orderId,
        provider: PaymentProvider.ZARINPAL,
        status: PaymentTransactionStatus.REDIRECTED,
        amountToman: 10000,
        gatewayAuthority: authority,
        idempotencyKey: `${prefix}payment`,
      },
    });

    transactionId = tx.id;
  });

  afterAll(async () => {
    try {
      await prisma.paymentTransaction.deleteMany({
        where: { id: transactionId },
      });

      await prisma.enrollment.deleteMany({
        where: { userId, courseId },
      });

      await prisma.order.deleteMany({
        where: { id: orderId },
      });

      await prisma.course.deleteMany({
        where: { id: courseId },
      });

      await prisma.user.deleteMany({
        where: { id: userId },
      });
    } finally {
      await prisma.$disconnect();
    }
  });

  const callback = () => service.handleCallback(
    PaymentProvider.ZARINPAL,
    {
      Authority: authority,
      Status: "OK",
      orderId,
    },
  );


  it("preserves uncertain payments without granting access or recording terminal failure", async () => {
    verifyPayment.mockResolvedValueOnce({
      ok: false,
      reason: "Synthetic temporary gateway timeout",
    });

    const result = await callback();

    expect(verifyPayment).toHaveBeenCalledTimes(1);
    expect(result.outcome).toBe("pending");

    expect(result.redirectPath).toBe(
      `/payments/pending?orderId=${encodeURIComponent(orderId)}`,
    );

    const order = await prisma.order.findUniqueOrThrow({
      where: { id: orderId },
    });

    const tx = await prisma.paymentTransaction.findUniqueOrThrow({
      where: { id: transactionId },
    });

    expect(order.status).toBe(
      OrderStatus.AWAITING_GATEWAY,
    );

    expect(tx.status).toBe(
      PaymentTransactionStatus.CALLBACK_RECEIVED,
    );

    expect(await prisma.enrollment.count({
      where: { userId, courseId },
    })).toBe(0);

    expect(emit).not.toHaveBeenCalled();
    expect(credit).not.toHaveBeenCalled();
    expect(queue).not.toHaveBeenCalled();
  });

  it("recovers the same uncertain payment exactly once under concurrent callbacks", async () => {
    // The previous verification returned an unknown result. Rechecks may claim
    // the same attempt after its verification lease expires.
    await prisma.paymentTransaction.update({
      where: { id: transactionId },
      data: { updatedAt: new Date(Date.now() - 31_000) },
    });
    const results = await Promise.allSettled(
      Array.from({ length: 8 }, () => callback()),
    );

    expect(results.some(
      (r) => r.status === "fulfilled",
    )).toBe(true);

    const order = await prisma.order.findUniqueOrThrow({
      where: { id: orderId },
    });

    const tx = await prisma.paymentTransaction.findUniqueOrThrow({
      where: { id: transactionId },
    });

    expect(order.status).toBe(OrderStatus.PAID);

    expect(tx.status).toBe(
      PaymentTransactionStatus.VERIFIED,
    );

    expect(await prisma.enrollment.count({
      where: { userId, courseId },
    })).toBe(1);

    expect(emit).toHaveBeenCalledTimes(1);
    expect(credit).toHaveBeenCalledTimes(1);
    expect(queue).toHaveBeenCalledTimes(1);
  });

  it("replayed callback does not repeat paid side effects", async () => {
    const result = await callback();

    expect(result.outcome).toBe("already_paid");

    expect(emit).toHaveBeenCalledTimes(1);
    expect(credit).toHaveBeenCalledTimes(1);
    expect(queue).toHaveBeenCalledTimes(1);
  });
});
