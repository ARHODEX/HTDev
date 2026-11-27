/**
 * Wave A refund / entitlement integration tests.
 * Requires DATABASE_URL pointing at disposable DB (zharfa_wave_a_test).
 * Never mutate shared `zharfa` or Production.
 */
import {
  CourseOfferKind,
  CoursePublicationStatus,
  EnrollmentAccessSource,
  OrderStatus,
  PaymentProvider,
  PaymentTransactionStatus,
  PrismaClient,
  SpotPlayerAccessSource,
  SpotPlayerLicenseStatus,
  SpotPlayerProviderReconcileStatus,
  UserRole,
} from "@zharfa/database";
import { createHash } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CourseEntitlementService } from "./course-entitlement.service";

const WAVE_A_DB_HINT = "zharfa_wave_a_test";

describe("Wave A refund entitlement (DB integration)", () => {
  const url = process.env.DATABASE_URL ?? "";
  const isolated = url.includes(WAVE_A_DB_HINT);
  if (!isolated) {
    it.skip(`skipped: set DATABASE_URL to …/${WAVE_A_DB_HINT}`, () => {});
    return;
  }

  const prisma = new PrismaClient();
  const entitlement = new CourseEntitlementService(prisma as never);
  const prefix = `wa_${Date.now().toString(36)}_`;

  let studentId = "";
  let ownerId = "";
  let paidCourseId = "";
  let freeCourseId = "";
  let order1Id = "";
  let paymentTxId = "";

  beforeAll(async () => {
    process.env.ADMIN_REFUND_REVOKE_V1 = "true";

    const owner = await prisma.user.create({
      data: {
        username: `${prefix}owner`,
        usernameNormalized: `${prefix}owner`,
        email: `${prefix}owner@example.com`,
        displayName: "Wave A Owner",
        role: UserRole.OWNER,
      },
    });
    ownerId = owner.id;

    const student = await prisma.user.create({
      data: {
        username: `${prefix}stu`,
        usernameNormalized: `${prefix}stu`,
        email: `${prefix}stu@example.com`,
        displayName: "Wave A Student",
        role: UserRole.STUDENT,
      },
    });
    studentId = student.id;

    const paid = await prisma.course.create({
      data: {
        slug: `${prefix}paid`,
        title: "Wave A Paid",
        publicationStatus: CoursePublicationStatus.PUBLISHED,
        offerKind: CourseOfferKind.PAID,
        priceToman: 100_000,
        publishedAt: new Date(),
      },
    });
    paidCourseId = paid.id;

    const free = await prisma.course.create({
      data: {
        slug: `${prefix}free`,
        title: "Wave A Free",
        publicationStatus: CoursePublicationStatus.PUBLISHED,
        offerKind: CourseOfferKind.FREE,
        priceToman: 0,
        publishedAt: new Date(),
      },
    });
    freeCourseId = free.id;
  });

  afterAll(async () => {
    await prisma.refundAccessEvent.deleteMany({
      where: { userId: studentId },
    });
    await prisma.playbackSession.deleteMany({ where: { userId: studentId } });
    await prisma.spotPlayerLicense.deleteMany({
      where: { userId: studentId },
    });
    await prisma.paymentTransaction.deleteMany({
      where: { order: { userId: studentId } },
    });
    await prisma.order.deleteMany({ where: { userId: studentId } });
    await prisma.enrollment.deleteMany({ where: { userId: studentId } });
    await prisma.course.deleteMany({
      where: { id: { in: [paidCourseId, freeCourseId] } },
    });
    await prisma.user.deleteMany({
      where: { id: { in: [studentId, ownerId] } },
    });
    await prisma.$disconnect();
  });

  it("1. PAID purchase grants access", async () => {
    const order = await prisma.order.create({
      data: {
        userId: studentId,
        courseId: paidCourseId,
        listPriceToman: 100_000,
        amountToman: 100_000,
        status: OrderStatus.PAID,
        paymentProvider: PaymentProvider.ZARINPAL,
        paidAt: new Date(),
      },
    });
    order1Id = order.id;

    const tx = await prisma.paymentTransaction.create({
      data: {
        orderId: order.id,
        provider: PaymentProvider.ZARINPAL,
        status: PaymentTransactionStatus.VERIFIED,
        amountToman: 100_000,
        gatewayAuthority: `${prefix}auth1`,
        gatewayRefId: `${prefix}ref1`,
        idempotencyKey: `${prefix}pay1`,
        verifiedAt: new Date(),
      },
    });
    paymentTxId = tx.id;

    await prisma.$transaction(async (db) => {
      await entitlement.activatePaidEnrollment(db, {
        userId: studentId,
        courseId: paidCourseId,
        orderId: order.id,
      });
    });

    await prisma.spotPlayerLicense.create({
      data: {
        userId: studentId,
        courseId: paidCourseId,
        orderId: order.id,
        accessSource: SpotPlayerAccessSource.PAID_ORDER,
        status: SpotPlayerLicenseStatus.SUCCEEDED,
        licenseKey: `${prefix}key1`,
        spotPlayerLicenseId: `${prefix}sp1`,
        idempotencyKey: `access:${studentId}:${paidCourseId}`,
        provisionedAt: new Date(),
      },
    });

    const hash = createHash("sha256").update(`${prefix}sess1`).digest("hex");
    await prisma.playbackSession.create({
      data: {
        userId: studentId,
        courseId: paidCourseId,
        status: "ACTIVE",
        tokenHash: hash,
        expiresAt: new Date(Date.now() + 120_000),
      },
    });

    const snap = await entitlement.evaluateAccess(
      studentId,
      paidCourseId,
      CourseOfferKind.PAID,
    );
    expect(snap.entitled).toBe(true);
    expect(snap.reason).toBe("paid_order");
  });

  it("2+3+8. REFUNDED denies leftover enrollment and revokes sessions", async () => {
    await prisma.order.update({
      where: { id: order1Id },
      data: {
        status: OrderStatus.REFUNDED,
        adminRefundDecidedAt: new Date(),
        adminRefundDecidedByUserId: ownerId,
      },
    });

    const result = await entitlement.applyRefundAccessRevocation({
      orderId: order1Id,
      actorId: ownerId,
    });
    expect(result.performed).toBe(true);
    expect(result.sessionsRevoked).toBeGreaterThanOrEqual(1);

    const enr = await prisma.enrollment.findUnique({
      where: {
        userId_courseId: { userId: studentId, courseId: paidCourseId },
      },
    });
    expect(enr?.revokedAt).not.toBeNull();

    const snap = await entitlement.evaluateAccess(
      studentId,
      paidCourseId,
      CourseOfferKind.PAID,
    );
    expect(snap.entitled).toBe(false);

    const active = await prisma.playbackSession.count({
      where: {
        userId: studentId,
        courseId: paidCourseId,
        status: "ACTIVE",
      },
    });
    expect(active).toBe(0);
  });

  it("6. Duplicate refund is idempotent", async () => {
    const again = await entitlement.applyRefundAccessRevocation({
      orderId: order1Id,
      actorId: ownerId,
    });
    expect(again.performed).toBe(false);
    expect(again.skippedReason).toBe("already_applied");

    const events = await prisma.refundAccessEvent.count({
      where: { orderId: order1Id },
    });
    expect(events).toBe(1);
  });

  it("9. SpotPlayer failure / pending reconcile is recorded", async () => {
    const lic = await prisma.spotPlayerLicense.findUnique({
      where: {
        userId_courseId: { userId: studentId, courseId: paidCourseId },
      },
    });
    expect(lic?.localRevokedAt).not.toBeNull();
    expect(lic?.providerReconcileStatus).toBe(
      SpotPlayerProviderReconcileStatus.PROVIDER_REVOKE_REQUIRED,
    );

    const marked = await entitlement.markSpotPlayerManualReconcile({
      licenseId: lic!.id,
      actorId: ownerId,
      note: "Panel checked; revoke pending provider support",
      confirmed: false,
    });
    expect(marked.providerReconcileStatus).toBe(
      SpotPlayerProviderReconcileStatus.PROVIDER_REVOKE_FAILED,
    );
  });

  it("10. Refund does not delete payment history", async () => {
    const tx = await prisma.paymentTransaction.findUnique({
      where: { id: paymentTxId },
    });
    expect(tx).not.toBeNull();
    expect(tx?.status).toBe(PaymentTransactionStatus.VERIFIED);
    const order = await prisma.order.findUnique({ where: { id: order1Id } });
    expect(order?.status).toBe(OrderStatus.REFUNDED);
  });

  it("4. Another valid PAID order preserves access", async () => {
    // Reset enrollment for clean second purchase
    await prisma.enrollment.deleteMany({
      where: { userId: studentId, courseId: paidCourseId },
    });
    await prisma.spotPlayerLicense.deleteMany({
      where: { userId: studentId, courseId: paidCourseId },
    });
    await prisma.refundAccessEvent.deleteMany({
      where: { userId: studentId, courseId: paidCourseId },
    });
    await prisma.order.deleteMany({
      where: { userId: studentId, courseId: paidCourseId },
    });

    const a = await prisma.order.create({
      data: {
        userId: studentId,
        courseId: paidCourseId,
        listPriceToman: 100_000,
        amountToman: 100_000,
        status: OrderStatus.PAID,
        paidAt: new Date(),
      },
    });
    const b = await prisma.order.create({
      data: {
        userId: studentId,
        courseId: paidCourseId,
        listPriceToman: 100_000,
        amountToman: 100_000,
        status: OrderStatus.PAID,
        paidAt: new Date(),
      },
    });
    await prisma.$transaction(async (db) => {
      await entitlement.activatePaidEnrollment(db, {
        userId: studentId,
        courseId: paidCourseId,
        orderId: b.id,
      });
    });

    await prisma.order.update({
      where: { id: a.id },
      data: { status: OrderStatus.REFUNDED },
    });
    const rev = await entitlement.applyRefundAccessRevocation({
      orderId: a.id,
      actorId: ownerId,
    });
    expect(rev.performed).toBe(false);
    expect(rev.skippedReason).toBe("other_paid_order_remains");

    const snap = await entitlement.evaluateAccess(
      studentId,
      paidCourseId,
      CourseOfferKind.PAID,
    );
    expect(snap.entitled).toBe(true);
    expect(snap.remainingPaidOrderIds).toContain(b.id);
  });

  it("5. Explicit MANUAL grant preserves access after refund", async () => {
    await prisma.refundAccessEvent.deleteMany({
      where: { userId: studentId, courseId: paidCourseId },
    });
    await prisma.order.updateMany({
      where: { userId: studentId, courseId: paidCourseId },
      data: { status: OrderStatus.REFUNDED },
    });
    await prisma.enrollment.update({
      where: {
        userId_courseId: { userId: studentId, courseId: paidCourseId },
      },
      data: {
        accessSource: EnrollmentAccessSource.MANUAL,
        revokedAt: null,
        revokeReason: null,
        revokedByOrderId: null,
      },
    });

    const last = await prisma.order.findFirst({
      where: { userId: studentId, courseId: paidCourseId },
      orderBy: { createdAt: "desc" },
    });
    const rev = await entitlement.applyRefundAccessRevocation({
      orderId: last!.id,
      actorId: ownerId,
    });
    expect(rev.skippedReason).toBe("independent_grant");

    const snap = await entitlement.evaluateAccess(
      studentId,
      paidCourseId,
      CourseOfferKind.PAID,
    );
    expect(snap.entitled).toBe(true);
    expect(snap.reason).toContain("independent_grant");
  });

  it("11+12. Re-purchase grants fresh access; old revoke cannot disable new gen", async () => {
    await prisma.refundAccessEvent.deleteMany({
      where: { userId: studentId, courseId: paidCourseId },
    });
    await prisma.order.updateMany({
      where: { userId: studentId, courseId: paidCourseId },
      data: { status: OrderStatus.REFUNDED },
    });
    await prisma.enrollment.update({
      where: {
        userId_courseId: { userId: studentId, courseId: paidCourseId },
      },
      data: {
        accessSource: EnrollmentAccessSource.PAID_ORDER,
        revokedAt: new Date(),
        revokeReason: "order_refunded",
        accessGeneration: 1,
      },
    });
    await prisma.spotPlayerLicense.create({
      data: {
        userId: studentId,
        courseId: paidCourseId,
        accessSource: SpotPlayerAccessSource.PAID_ORDER,
        status: SpotPlayerLicenseStatus.SUCCEEDED,
        licenseKey: `${prefix}old`,
        idempotencyKey: `access:${studentId}:${paidCourseId}`,
        localRevokedAt: new Date(),
        accessGeneration: 1,
        providerReconcileStatus:
          SpotPlayerProviderReconcileStatus.PROVIDER_REVOKE_REQUIRED,
      },
    }).catch(async () => {
      await prisma.spotPlayerLicense.update({
        where: {
          userId_courseId: { userId: studentId, courseId: paidCourseId },
        },
        data: {
          localRevokedAt: new Date(),
          accessGeneration: 1,
          providerReconcileStatus:
            SpotPlayerProviderReconcileStatus.PROVIDER_REVOKE_REQUIRED,
        },
      });
    });

    const fresh = await prisma.order.create({
      data: {
        userId: studentId,
        courseId: paidCourseId,
        listPriceToman: 100_000,
        amountToman: 100_000,
        status: OrderStatus.PAID,
        paidAt: new Date(),
      },
    });
    await prisma.$transaction(async (db) => {
      await entitlement.activatePaidEnrollment(db, {
        userId: studentId,
        courseId: paidCourseId,
        orderId: fresh.id,
      });
    });

    const enr = await prisma.enrollment.findUnique({
      where: {
        userId_courseId: { userId: studentId, courseId: paidCourseId },
      },
    });
    expect(enr?.revokedAt).toBeNull();
    expect(enr!.accessGeneration).toBeGreaterThanOrEqual(2);

    const lic = await prisma.spotPlayerLicense.findUnique({
      where: {
        userId_courseId: { userId: studentId, courseId: paidCourseId },
      },
    });
    expect(lic?.localRevokedAt).toBeNull();
    expect(lic!.accessGeneration).toBeGreaterThanOrEqual(2);

    // Stale revoke for old order: create synthetic event gap then call with old order
    // whose generation no longer matches license — license must stay active.
    const oldOrders = await prisma.order.findMany({
      where: {
        userId: studentId,
        courseId: paidCourseId,
        status: OrderStatus.REFUNDED,
      },
      orderBy: { createdAt: "asc" },
    });
    const staleOrder = oldOrders[0];
    expect(staleOrder).toBeDefined();
    await prisma.refundAccessEvent.deleteMany({
      where: { orderId: staleOrder!.id },
    });

    // Stale refund while a fresher PAID order remains must not strip access.
    const staleResult = await entitlement.applyRefundAccessRevocation({
      orderId: staleOrder!.id,
      actorId: ownerId,
    });
    expect(staleResult.skippedReason).toBe("other_paid_order_remains");

    const snap = await entitlement.evaluateAccess(
      studentId,
      paidCourseId,
      CourseOfferKind.PAID,
    );
    expect(snap.entitled).toBe(true);

    const licAfter = await prisma.spotPlayerLicense.findUnique({
      where: {
        userId_courseId: { userId: studentId, courseId: paidCourseId },
      },
    });
    expect(licAfter?.localRevokedAt).toBeNull();
  });

  it("13. Concurrent purchase/refund keeps entitlement consistent", async () => {
    const course = await prisma.course.create({
      data: {
        slug: `${prefix}race`,
        title: "Wave A Race",
        publicationStatus: CoursePublicationStatus.PUBLISHED,
        offerKind: CourseOfferKind.PAID,
        priceToman: 50_000,
        publishedAt: new Date(),
      },
    });
    const o1 = await prisma.order.create({
      data: {
        userId: studentId,
        courseId: course.id,
        listPriceToman: 50_000,
        amountToman: 50_000,
        status: OrderStatus.PAID,
        paidAt: new Date(),
      },
    });
    await prisma.$transaction(async (db) => {
      await entitlement.activatePaidEnrollment(db, {
        userId: studentId,
        courseId: course.id,
        orderId: o1.id,
      });
    });

    const o2Promise = prisma.order.create({
      data: {
        userId: studentId,
        courseId: course.id,
        listPriceToman: 50_000,
        amountToman: 50_000,
        status: OrderStatus.PAID,
        paidAt: new Date(),
      },
    });

    await prisma.order.update({
      where: { id: o1.id },
      data: { status: OrderStatus.REFUNDED },
    });

    const [o2] = await Promise.all([
      o2Promise,
      entitlement.applyRefundAccessRevocation({
        orderId: o1.id,
        actorId: ownerId,
      }),
    ]);

    await prisma.$transaction(async (db) => {
      await entitlement.activatePaidEnrollment(db, {
        userId: studentId,
        courseId: course.id,
        orderId: o2.id,
      });
    });

    const snap = await entitlement.evaluateAccess(
      studentId,
      course.id,
      CourseOfferKind.PAID,
    );
    expect(snap.entitled).toBe(true);

    await prisma.refundAccessEvent.deleteMany({ where: { courseId: course.id } });
    await prisma.enrollment.deleteMany({ where: { courseId: course.id } });
    await prisma.order.deleteMany({ where: { courseId: course.id } });
    await prisma.course.delete({ where: { id: course.id } });
  });

  it("15. Feature flag off skips NEW revoke; existing revoked stays revoked", async () => {
    const course = await prisma.course.create({
      data: {
        slug: `${prefix}flag`,
        title: "Wave A Flag",
        publicationStatus: CoursePublicationStatus.PUBLISHED,
        offerKind: CourseOfferKind.PAID,
        priceToman: 10_000,
        publishedAt: new Date(),
      },
    });
    const order = await prisma.order.create({
      data: {
        userId: studentId,
        courseId: course.id,
        listPriceToman: 10_000,
        amountToman: 10_000,
        status: OrderStatus.REFUNDED,
        paidAt: new Date(),
        adminRefundDecidedAt: new Date(),
      },
    });
    await prisma.enrollment.create({
      data: {
        userId: studentId,
        courseId: course.id,
        accessSource: EnrollmentAccessSource.PAID_ORDER,
        revokedAt: new Date(),
        revokeReason: "order_refunded",
      },
    });

    process.env.ADMIN_REFUND_REVOKE_V1 = "false";
    const skipped = await entitlement.applyRefundAccessRevocation({
      orderId: order.id,
      actorId: ownerId,
    });
    expect(skipped.skippedReason).toBe("ADMIN_REFUND_REVOKE_V1_disabled");

    const enr = await prisma.enrollment.findUnique({
      where: {
        userId_courseId: { userId: studentId, courseId: course.id },
      },
    });
    expect(enr?.revokedAt).not.toBeNull();

    const denied = await entitlement.evaluateAccess(
      studentId,
      course.id,
      CourseOfferKind.PAID,
    );
    expect(denied.entitled).toBe(false);

    process.env.ADMIN_REFUND_REVOKE_V1 = "true";
    await prisma.enrollment.deleteMany({ where: { courseId: course.id } });
    await prisma.refundAccessEvent.deleteMany({ where: { courseId: course.id } });
    await prisma.order.delete({ where: { id: order.id } });
    await prisma.course.delete({ where: { id: course.id } });
  });

  it("Concurrent duplicate refunds create exactly one access event", async () => {
    const course = await prisma.course.create({
      data: {
        slug: `${prefix}duplicate-refund`,
        title: "Concurrent Refund Test",
        publicationStatus: CoursePublicationStatus.PUBLISHED,
        offerKind: CourseOfferKind.PAID,
        priceToman: 10000,
        publishedAt: new Date(),
      },
    });

    try {
      const order = await prisma.order.create({
        data: {
          userId: studentId,
          courseId: course.id,
          listPriceToman: 10000,
          amountToman: 10000,
          status: OrderStatus.PAID,
          paidAt: new Date(),
        },
      });

      await prisma.$transaction(async (db) => {
        await entitlement.activatePaidEnrollment(db, {
          userId: studentId,
          courseId: course.id,
          orderId: order.id,
        });
      });

      await prisma.order.update({
        where: { id: order.id },
        data: { status: OrderStatus.REFUNDED },
      });

      const results = await Promise.all([
        entitlement.applyRefundAccessRevocation({
          orderId: order.id,
          actorId: ownerId,
        }),
        entitlement.applyRefundAccessRevocation({
          orderId: order.id,
          actorId: ownerId,
        }),
      ]);

      expect(
        results.filter((r) => r.performed),
      ).toHaveLength(1);

      expect(
        results.filter((r) => r.skippedReason === "already_applied"),
      ).toHaveLength(1);

      expect(await prisma.refundAccessEvent.count({
        where: { orderId: order.id },
      })).toBe(1);

      const access = await entitlement.evaluateAccess(
        studentId,
        course.id,
        CourseOfferKind.PAID,
      );

      expect(access.entitled).toBe(false);
    } finally {
      await prisma.refundAccessEvent.deleteMany({
        where: { courseId: course.id },
      });

      await prisma.enrollment.deleteMany({
        where: { courseId: course.id },
      });

      await prisma.order.deleteMany({
        where: { courseId: course.id },
      });

      await prisma.course.delete({
        where: { id: course.id },
      });
    }
  });

  it("16. FREE DX VOD enrollment remains functional", async () => {
    await prisma.$transaction(async (db) => {
      await entitlement.activateFreeEnrollment(db, {
        userId: studentId,
        courseId: freeCourseId,
      });
    });
    const snap = await entitlement.evaluateAccess(
      studentId,
      freeCourseId,
      CourseOfferKind.FREE,
    );
    expect(snap.entitled).toBe(true);
    expect(snap.reason).toBe("free_enrollment_active");
  });
});
