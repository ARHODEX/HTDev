import { reserveCheckoutOrder } from "./checkout-reservation";
import {
  shouldDeferFailedVerification,
} from "./gateways/payment-verification-policy";

import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
  forwardRef,
} from "@nestjs/common";
import {
  CourseOfferKind,
  CoursePublicationStatus,
  NotificationEventType,
  OrderStatus,
  PaymentProvider,
  PaymentTransactionStatus,
  Prisma,
} from "@zharfa/database";
import { isPurchasableOffer } from "../catalog/course-state";
import { decimalToNumber, formatTomanLabel, toDecimal } from "../catalog/pricing";
import { CourseEntitlementService } from "../entitlement/course-entitlement.service";
import { InstructorFinanceService } from "../instructor/instructor-finance.service";
import { NotificationsService } from "../notifications/notifications.service";
import { PrismaService } from "../prisma/prisma.service";
import { SpotPlayerService } from "../spotplayer/spotplayer.service";
import { applyCoupon, normalizeCouponCode } from "./coupon-math";
import { amountInt, toPublicOrder } from "./commerce.mapper";
import { GatewayRegistryService } from "./gateways/gateway-registry.service";
import {
  assertOrderTransition,
  assertPaymentTransition,
  isOrderTerminal,
} from "./order-status";

@Injectable()
export class CommerceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gateways: GatewayRegistryService,
    private readonly courseEntitlement: CourseEntitlementService,
    @Optional()
    @Inject(forwardRef(() => SpotPlayerService))
    private readonly spotplayer?: SpotPlayerService,
    @Optional()
    @Inject(forwardRef(() => NotificationsService))
    private readonly notifications?: NotificationsService,
    @Optional()
    @Inject(forwardRef(() => InstructorFinanceService))
    private readonly instructorFinance?: InstructorFinanceService,
  ) {}

  async getCheckoutOptions(courseSlug: string) {
    const course = await this.requirePurchasableCourse(courseSlug);
    const gateways = await this.gateways.listGatewayViews();
    const purchaseEnabled = gateways.some((g) => g.usableAtCheckout);
    return {
      course: {
        id: course.id,
        slug: course.slug,
        title: course.title,
        offerKind: course.offerKind,
        priceToman: decimalToNumber(course.priceToman),
        priceLabel: formatTomanLabel(course.priceToman),
      },
      gateways,
      purchaseEnabled,
      integrationNote: purchaseEnabled
        ? null
        : "هیچ درگاه قابل‌استفاده‌ای فعال نیست — خرید پولی غیرفعال است (IMPLEMENTED_BUT_CREDENTIALS_REQUIRED یا DISABLED).",
    };
  }

  async validateCoupon(courseSlug: string, couponCode: string) {
    const course = await this.requirePurchasableCourse(courseSlug);
    const coupon = await this.findActiveCoupon(couponCode);
    if (!coupon) {
      throw new BadRequestException("کد تخفیف یافت نشد.");
    }
    const result = applyCoupon(course.priceToman, coupon);
    if (!result.ok) {
      throw new BadRequestException(result.reason);
    }
    return {
      couponCode: coupon.code,
      listPriceToman: decimalToNumber(result.listPriceToman),
      discountToman: decimalToNumber(result.discountToman),
      amountToman: decimalToNumber(result.amountToman),
      amountLabel: formatTomanLabel(result.amountToman),
    };
  }

  async startCheckout(
    userId: string,
    input: {
      courseSlug: string;
      expectedAmountToman?: number;
      couponCode?: string;
      provider?: PaymentProvider;
      email?: string | null;
      phone?: string | null;
    },
  ) {
    const course = await this.requirePurchasableCourse(input.courseSlug);

    const existingEnrollment = await this.prisma.enrollment.findUnique({
      where: {
        userId_courseId: { userId, courseId: course.id },
      },
    });
    if (existingEnrollment) {
      throw new ConflictException("قبلاً به این دوره دسترسی دارید.");
    }

    const paidOrder = await this.prisma.order.findFirst({
      where: {
        userId,
        courseId: course.id,
        status: OrderStatus.PAID,
      },
    });
    if (paidOrder) {
      throw new ConflictException("سفارش پرداخت‌شده برای این دوره وجود دارد.");
    }

    let listPrice = toDecimal(course.priceToman);
    let discount = new Prisma.Decimal(0);
    let amount = listPrice;
    let couponId: string | null = null;
    let couponCodeSnap: string | null = null;

    if (input.couponCode?.trim()) {
      const coupon = await this.findActiveCoupon(input.couponCode);
      if (!coupon) {
        throw new BadRequestException("کد تخفیف یافت نشد.");
      }
      const priced = applyCoupon(course.priceToman, coupon);
      if (!priced.ok) {
        throw new BadRequestException(priced.reason);
      }
      listPrice = priced.listPriceToman;
      discount = priced.discountToman;
      amount = priced.amountToman;
      couponId = coupon.id;
      couponCodeSnap = coupon.code;
    }

    // Free after coupon still needs an explicit path later; for now require payable > 0.
    if (amount.lessThanOrEqualTo(0)) {
      throw new BadRequestException(
        "مبلغ قابل پرداخت صفر است — مسیر رایگان جداگانه است و پرداخت جعلی نداریم.",
      );
    }

    if (input.expectedAmountToman !== undefined && !amount.equals(input.expectedAmountToman)) {
      throw new ConflictException({ code: "PRICE_CHANGED", message: "مبلغ سفارش تغییر کرده است. صفحه را تازه کنید و مبلغ جدید را بررسی کنید." });
    }

    const gateway = await this.gateways.resolveCheckoutProvider(input.provider);
    if (!gateway) {
      throw new ServiceUnavailableException({
        statusCode: 503,
        message:
          "هیچ درگاه پرداخت قابل‌استفاده‌ای پیکربندی نشده است.",
        integrationStatus: "IMPLEMENTED_BUT_CREDENTIALS_REQUIRED",
        code: "IMPLEMENTED_BUT_CREDENTIALS_REQUIRED",
      });
    }

    const order = await this.prisma.$transaction(async (db) => {
      const key = `checkout:${userId}:${course.id}`;
      await db.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
      const existing = await db.order.findFirst({
        where: { userId, courseId: course.id, status: { in: [OrderStatus.PENDING, OrderStatus.AWAITING_GATEWAY, OrderStatus.PAID] } },
        orderBy: { createdAt: "desc" },
      });
      if (existing) throw new ConflictException({
        code: existing.status === OrderStatus.PAID ? "COURSE_ALREADY_OWNED" : "PAYMENT_UNRESOLVED",
        message: existing.status === OrderStatus.PAID ? "قبلاً به این دوره دسترسی دارید." : "نتیجه پرداخت قبلی هنوز مشخص نیست. وضعیت سفارش را بررسی کنید.",
        orderId: existing.id,
      });
      if (couponId) {
        // The coupon row serializes reservations across different users/courses.
        // Pending orders are durable reservations, including unknown outcomes.
        await db.$queryRaw`SELECT id FROM "Coupon" WHERE id = ${couponId} FOR UPDATE`;
        const currentCoupon = await db.coupon.findUniqueOrThrow({ where: { id: couponId } });
        const reservations = await db.order.count({ where: { couponId, status: { in: [OrderStatus.PENDING, OrderStatus.AWAITING_GATEWAY] } } });
        const currentPrice = applyCoupon(course.priceToman, { ...currentCoupon, redemptionCount: currentCoupon.redemptionCount + reservations });
        if (!currentPrice.ok) throw new ConflictException({ code: "COUPON_UNAVAILABLE", message: currentPrice.reason });
        if (!currentPrice.amountToman.equals(amount)) throw new ConflictException({ code: "PRICE_CHANGED", message: "مبلغ سفارش تغییر کرده است. صفحه را تازه کنید و مبلغ جدید را بررسی کنید." });
      }
      return db.order.create({
      data: {
        userId,
        courseId: course.id,
        couponId,
        couponCode: couponCodeSnap,
        listPriceToman: listPrice,
        discountToman: discount,
        amountToman: amount,
        currency: "IRT",
        status: OrderStatus.PENDING,
        paymentProvider: gateway.provider,
      }),
      {
        isolationLevel:
          Prisma.TransactionIsolationLevel.ReadCommitted,
        maxWait: 5000,
        timeout: 10000,
      },
      });
    });

    const callbackUrl = this.callbackUrl(gateway.provider, order.id);
    const adapter = this.gateways.getAdapter(gateway.provider);
    const amountTomanInt = amountInt(amount);

    const created = await adapter.createPayment({
      amountToman: amountTomanInt,
      description: `خرید دوره ${course.title}`,
      callbackUrl,
      orderId: order.id,
      mobile: input.phone,
      email: input.email,
      sandbox: gateway.sandboxMode,
    });

    if (!created.ok) {
      if (created.outcomeUnknown) throw new ServiceUnavailableException({
        code: "PAYMENT_UNRESOLVED", orderId: order.id,
        message: "نتیجه درخواست پرداخت مشخص نیست. پیش از پرداخت دوباره، وضعیت سفارش را پیگیری کنید.",
      });
      assertOrderTransition(order.status, OrderStatus.FAILED);
      await this.prisma.order.update({
        where: { id: order.id },
        data: { status: OrderStatus.FAILED },
      });
      throw new ServiceUnavailableException({
        statusCode: 503,
        message:
          "ایجاد پرداخت به تأیید نهایی نرسید. پیش از تلاش مجدد وضعیت سفارش را بررسی کنید.",
        integrationStatus: created.integrationStatus,
        code: "CHECKOUT_RECONCILIATION_REQUIRED",
        orderId: order.id,
      });
    }

    const idempotencyKey = `${gateway.provider}:${created.authority}`;
    const tx = await this.prisma.$transaction(
      async (db) => {
        const changed = await db.order.updateMany({
          where: {
            id: order.id,
            status: OrderStatus.PENDING,
          },
          data: {
            status: OrderStatus.AWAITING_GATEWAY,
          },
        });

        if (changed.count !== 1) {
          throw new ConflictException(
            "Checkout reservation state changed",
          );
        }

        return db.paymentTransaction.create({
          data: {
            orderId: order.id,
            provider: gateway.provider,
            status: PaymentTransactionStatus.REDIRECTED,
            amountToman: amount,
            gatewayAuthority: created.authority,
            idempotencyKey,
          },
        });
      },
      {
        maxWait: 5000,
        timeout: 10000,
      },
    );

    return {
      orderId: order.id,
      transactionId: tx.id,
      provider: gateway.provider,
      amountToman: amountTomanInt,
      redirectUrl: created.redirectUrl,
      status: OrderStatus.AWAITING_GATEWAY,
    };
  }

  async recheckOrder(userId: string, orderId: string) {
    const order = await this.prisma.order.findFirst({ where: { id: orderId, userId } });
    if (!order) throw new NotFoundException("سفارش یافت نشد.");
    const transaction = await this.prisma.paymentTransaction.findFirst({ where: { orderId }, orderBy: { createdAt: "desc" } });
    if (order.status === OrderStatus.PAID) return { outcome: "already_paid", orderId };
    if (!transaction?.gatewayAuthority) return { outcome: "pending", orderId };
    return this.handleCallback(transaction.provider, { Authority: transaction.gatewayAuthority, orderId }, true);
  }

  /**
   * Gateway browser return + server-side verify.
   * Idempotent: duplicate callbacks for an already VERIFIED tx return the same success.
   * NEVER trusts browser Status alone without adapter.verifyPayment.
   */
  async handleCallback(
    provider: PaymentProvider,
    query: Record<string, string | undefined>,
    recheckOnly = false,
  ) {
    const authority =
      query.Authority ?? query.authority ?? query.transid ?? query.TransId;
    if (!authority) {
      throw new BadRequestException("شناسه درگاه (Authority/transid) موجود نیست.");
    }

    const callbackStatus = query.Status ?? query.status ?? null;
    const orderIdHint = query.orderId ?? null;

    const tx = await this.prisma.paymentTransaction.findFirst({
      where: {
        provider,
        gatewayAuthority: authority,
        ...(orderIdHint ? { orderId: orderIdHint } : {}),
      },
      include: {
        order: { include: { course: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!tx) {
      throw new NotFoundException("تراکنش متناظر یافت نشد.");
    }

    // Idempotent success path
    if (
      tx.status === PaymentTransactionStatus.VERIFIED &&
      tx.order.status === OrderStatus.PAID
    ) {
      return {
        outcome: "already_paid" as const,
        orderId: tx.orderId,
        redirectPath: `/payments/success?orderId=${tx.orderId}`,
      };
    }

    const pending = { outcome: "pending" as const, orderId: tx.orderId, redirectPath: `/payments/pending?orderId=${tx.orderId}` };
    if (tx.order.status === OrderStatus.REFUNDED || tx.status === PaymentTransactionStatus.FAILED || tx.status === PaymentTransactionStatus.CANCELED) {
      return { outcome: "failed" as const, orderId: tx.orderId, redirectPath: `/payments/failure?orderId=${tx.orderId}` };
    }
    // A short database lease prevents concurrent callbacks from verifying the same attempt.
    if (tx.status === PaymentTransactionStatus.CALLBACK_RECEIVED && tx.updatedAt.getTime() > Date.now() - 30_000) return pending;
    const claimed = await this.prisma.paymentTransaction.updateMany({
      where: { id: tx.id, updatedAt: tx.updatedAt, status: { in: [PaymentTransactionStatus.REDIRECTED, PaymentTransactionStatus.CALLBACK_RECEIVED] } },
      data: { status: PaymentTransactionStatus.CALLBACK_RECEIVED },
    });
    if (claimed.count !== 1) return pending;

    const adapter = this.gateways.getAdapter(provider);
    const gatewaySetting = await this.prisma.paymentGatewaySetting.findUnique({
      where: { provider },
    });
    const verify = await adapter.verifyPayment({
      amountToman: amountInt(tx.amountToman),
      authority,
      callbackStatus,
      sandbox: gatewaySetting?.sandboxMode,
      trackingNumber:
        query.tracking_number ?? query.trackingNumber ?? null,
      cardNumber: query.cardnumber ?? query.card_number ?? null,
      bank: query.bank ?? null,
    });

    if (!verify.ok) {
      // A user may recheck while the gateway is still processing the payment.
      // A negative check at that moment is not evidence that another charge is safe.
      if (recheckOnly || verify.outcomeUnknown || verify.integrationStatus || shouldDeferFailedVerification(provider, verify)) return pending;
      assertPaymentTransition(
        PaymentTransactionStatus.CALLBACK_RECEIVED,
        PaymentTransactionStatus.FAILED,
      );
      assertOrderTransition(tx.order.status, OrderStatus.FAILED);
      const failureRecorded = await this.prisma.$transaction(async (db) => {
        const changed = await db.paymentTransaction.updateMany({
          where: {
            id: tx.id,
            status: PaymentTransactionStatus.CALLBACK_RECEIVED,
          },
          data: {
            status: PaymentTransactionStatus.FAILED,
            failureReason: verify.reason,
            verifyPayload: (verify.raw ?? {
              reason: verify.reason,
            }) as Prisma.InputJsonValue,
          },
        });

        if (changed.count !== 1) {
          return false;
        }

        const orderChanged = await db.order.updateMany({
          where: {
            id: tx.orderId,
            status: tx.order.status,
          },
          data: {
            status: OrderStatus.FAILED,
          },
        });

        if (orderChanged.count !== 1) {
          throw new ConflictException(
            "Order state changed during payment verification",
          );
        }

        return true;
      });

      if (!failureRecorded) {
        const current = await this.prisma.paymentTransaction.findUnique({
          where: { id: tx.id },
          include: { order: true },
        });

        if (
          current?.status === PaymentTransactionStatus.VERIFIED &&
          current.order.status === OrderStatus.PAID
        ) {
          return {
            outcome: "already_paid" as const,
            orderId: current.orderId,
            redirectPath: `/payments/success?orderId=${current.orderId}`,
          };
        }

        throw new ConflictException(
          "Payment state changed during verification",
        );
      }

      try {
        await this.notifications?.emit({
          userId: tx.order.userId,
          eventType: NotificationEventType.ORDER_FAILED,
          context: {
            courseTitle: tx.order.course?.title,
            orderId: tx.orderId,
            detail: verify.reason,
          },
          payload: { orderId: tx.orderId, reason: verify.reason },
        });
      } catch {
        /* non-blocking */
      }

      return {
        outcome: "failed" as const,
        orderId: tx.orderId,
        reason: verify.reason,
        redirectPath: `/payments/failure?orderId=${tx.orderId}`,
      };
    }

    const newlyVerified = await this.markPaidIdempotent({
      transactionId: tx.id,
      orderId: tx.orderId,
      userId: tx.order.userId,
      courseId: tx.order.courseId,
      couponId: tx.order.couponId,
      refId: verify.refId,
      verifyPayload: verify.raw,
    });

    if (!newlyVerified) {
      return {
        outcome: "already_paid" as const,
        orderId: tx.orderId,
        redirectPath: `/payments/success?orderId=${tx.orderId}`,
      };
    }


    try {
      await this.instructorFinance?.creditFromPaidOrder(tx.orderId);
    } catch {
      // Ledger is idempotent; admin/finance retry can settle later.
    }

    try {
      await this.notifications?.emit({
        userId: tx.order.userId,
        eventType: NotificationEventType.ORDER_PAID,
        context: {
          courseTitle: tx.order.course?.title,
          orderId: tx.orderId,
        },
        payload: { orderId: tx.orderId, courseId: tx.order.courseId },
      });
    } catch {
      /* non-blocking */
    }

    // Access provisioning is separate from payment — queue after PAID only.
    // Failures here must not roll back OrderStatus.PAID.
    try {
      await this.spotplayer?.queueAfterPaidOrder(tx.orderId);
    } catch {
      // Worker/admin retry path covers queue outages.
    }

    return {
      outcome: "paid" as const,
      orderId: tx.orderId,
      alreadyVerified: verify.alreadyVerified,
      redirectPath: `/payments/success?orderId=${tx.orderId}`,
    };
  }

  async getOrderForUser(userId: string, orderId: string) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, userId },
      include: {
        course: {
          select: { id: true, slug: true, title: true, coverAsset: true },
        },
        transactions: { orderBy: { createdAt: "desc" }, take: 1 },
      },
    });
    if (!order) throw new NotFoundException("سفارش یافت نشد.");
    return toPublicOrder(order);
  }

  async listOrdersForUser(userId: string) {
    const orders = await this.prisma.order.findMany({
      where: { userId },
      include: {
        course: {
          select: { id: true, slug: true, title: true, coverAsset: true },
        },
        transactions: { orderBy: { createdAt: "desc" }, take: 1 },
      },
      orderBy: { createdAt: "desc" },
    });
    return { items: orders.map(toPublicOrder) };
  }

  async listGatewaySettings() {
    return { gateways: await this.gateways.listGatewayViews() };
  }

  async updateGatewaySetting(input: {
    provider: PaymentProvider;
    technicalEnabled?: boolean;
    checkoutVisible?: boolean;
    isDefault?: boolean;
    sandboxMode?: boolean;
  }) {
    const gateways = await this.gateways.updateSetting(input.provider, input);
    return { gateways };
  }

  /**
   * Test helper: process a second callback for the same authority (idempotency).
   * Used by unit/integration tests — not a public "fake success" path.
   */
  async processDuplicateCallbackForTests(
    provider: PaymentProvider,
    authority: string,
  ) {
    return this.handleCallback(provider, {
      Authority: authority,
      Status: "OK",
      status: "1",
      transid: authority,
    });
  }

  private async markPaidIdempotent(input: {
    transactionId: string;
    orderId: string;
    userId: string;
    courseId: string;
    couponId: string | null;
    refId: string;
    verifyPayload: unknown;
  }) {
    return this.prisma.$transaction(async (db) => {
      const lock = `checkout:${input.userId}:${input.courseId}`;
      await db.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${lock}, 0))`;
      const fresh = await db.paymentTransaction.findUniqueOrThrow({
        where: { id: input.transactionId },
        include: { order: true },
      });

      if (
        fresh.status === PaymentTransactionStatus.VERIFIED &&
        fresh.order.status === OrderStatus.PAID
      ) {
        return false;
      }

      assertPaymentTransition(fresh.status, PaymentTransactionStatus.VERIFIED);
      if (!isOrderTerminal(fresh.order.status)) {
        assertOrderTransition(fresh.order.status, OrderStatus.PAID);
      } else if (fresh.order.status !== OrderStatus.PAID) {
        throw new ConflictException(
          `Cannot mark order paid from ${fresh.order.status}`,
        );
      }

      const verified = await db.paymentTransaction.updateMany({
        where: {
          id: input.transactionId,
          status: fresh.status,
        },
        data: {
          status: PaymentTransactionStatus.VERIFIED,
          gatewayRefId: input.refId || fresh.gatewayRefId,
          verifyPayload: input.verifyPayload as Prisma.InputJsonValue,
          verifiedAt: fresh.verifiedAt ?? new Date(),
          failureReason: null,
        },
      });

      if (verified.count !== 1) {
        throw new ConflictException(
          "Payment verification state changed",
        );
      }

      if (fresh.order.status !== OrderStatus.PAID) {
        const paid = await db.order.updateMany({
          where: {
            id: input.orderId,
            status: fresh.order.status,
          },
          data: {
            status: OrderStatus.PAID,
            paidAt: new Date(),
          },
        });

        if (paid.count !== 1) {
          throw new ConflictException(
            "Order state changed before enrollment activation",
          );
        }

        await this.courseEntitlement.activatePaidEnrollment(db, {
          userId: input.userId,
          courseId: input.courseId,
          orderId: input.orderId,
        });

        if (input.couponId) {
          const existing = await db.couponRedemption.findUnique({
            where: { orderId: input.orderId },
          });
          if (!existing) {
            await db.couponRedemption.create({
              data: {
                couponId: input.couponId,
                orderId: input.orderId,
                userId: input.userId,
              },
            });
            await db.coupon.update({
              where: { id: input.couponId },
              data: { redemptionCount: { increment: 1 } },
            });
          }
        }
      }
      return true;
    });
  }

  private callbackUrl(provider: PaymentProvider, orderId: string): string {
    const web =
      process.env.WEB_ORIGIN?.split(",")[0]?.trim() ?? "http://localhost:3000";
    const api =
      process.env.API_PUBLIC_URL?.trim() ||
      `http://localhost:${process.env.API_PORT ?? 4000}`;
    // Gateway hits API callback; API then redirects to honest web result pages.
    const path =
      provider === PaymentProvider.ZARINPAL
        ? `/commerce/callbacks/zarinpal`
        : `/commerce/callbacks/aqayepardakht`;
    const url = new URL(path, api);
    url.searchParams.set("orderId", orderId);
    // Keep web origin available for redirect composition
    url.searchParams.set("web", web);
    return url.toString();
  }

  private async requirePurchasableCourse(slug: string) {
    const course = await this.prisma.course.findUnique({ where: { slug } });
    if (
      !course ||
      course.publicationStatus !== CoursePublicationStatus.PUBLISHED
    ) {
      throw new NotFoundException("دوره یافت نشد.");
    }
    if (!isPurchasableOffer(course.offerKind)) {
      throw new BadRequestException(
        course.offerKind === CourseOfferKind.FREE
          ? "این دوره رایگان است و از مسیر خرید پولی عبور نمی‌کند."
          : "این دوره در حال حاضر قابل خرید نیست.",
      );
    }
    return course;
  }

  private async findActiveCoupon(code: string) {
    const normalized = normalizeCouponCode(code);
    if (!normalized) return null;
    return this.prisma.coupon.findUnique({
      where: { codeNormalized: normalized },
    });
  }
}
