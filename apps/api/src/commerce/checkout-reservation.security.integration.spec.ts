import {
  afterAll,
  beforeAll,
  describe,
  expect,
  it,
} from "vitest";

import { randomUUID } from "node:crypto";

import {
  CourseOfferKind,
  CoursePublicationStatus,
  OrderStatus,
  PaymentProvider,
  Prisma,
  PrismaClient,
} from "@zharfa/database";

import {
  reserveCheckoutOrder,
} from "./checkout-reservation";

const databaseUrl = process.env.DATABASE_URL ?? "";

if (
  process.env.NODE_ENV !== "test" ||
  !/^postgresql:\/\/security_test:[a-f0-9]+@127\.0\.0\.1:\d+\/zharfa_wave_a_test\?schema=public$/.test(
    databaseUrl,
  )
) {
  throw new Error(
    "ISOLATED_SECURITY_DATABASE_REQUIRED",
  );
}

const prisma = new PrismaClient();

describe("PostgreSQL checkout reservation concurrency", () => {
  beforeAll(async () => {
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("permits exactly one reservation across eight concurrent transactions", async () => {
    const suffix = randomUUID()
      .replace(/-/g, "")
      .slice(0, 16);

    const username = `checkout_${suffix}`;

    const user = await prisma.user.create({
      data: {
        username,
        usernameNormalized: username,
        email: `${username}@example.invalid`,
        displayName: "Synthetic checkout user",
        role: "STUDENT",
      },
    });

    const course = await prisma.course.create({
      data: {
        slug: `checkout-${suffix}`,
        title: "Synthetic checkout course",
        publicationStatus:
          CoursePublicationStatus.PUBLISHED,
        offerKind: CourseOfferKind.PAID,
        priceToman: new Prisma.Decimal(10000),
        publishedAt: new Date(),
      },
    });

    const data = {
      userId: user.id,
      courseId: course.id,
      paymentProvider: PaymentProvider.ZARINPAL,
      listPriceToman: new Prisma.Decimal(10000),
      amountToman: new Prisma.Decimal(10000),
      currency: "IRT",
    };

    const results = await Promise.allSettled(
      Array.from({ length: 8 }, () =>
        prisma.$transaction(
          (db) => reserveCheckoutOrder(
            db,
            data,
          ),
          {
            isolationLevel:
              Prisma.TransactionIsolationLevel.ReadCommitted,
            maxWait: 10000,
            timeout: 15000,
          },
        ),
      ),
    );

    const successful = results.filter(
      (result) => result.status === "fulfilled",
    );

    const rejected = results.filter(
      (result) => result.status === "rejected",
    );

    expect(successful).toHaveLength(1);
    expect(rejected).toHaveLength(7);

    for (const result of rejected) {
      if (result.status === "rejected") {
        expect(result.reason).toMatchObject({
          status: 409,
          response: expect.objectContaining({
            code: "CHECKOUT_ALREADY_EXISTS",
          }),
        });
      }
    }

    const orders = await prisma.order.findMany({
      where: {
        userId: user.id,
        courseId: course.id,
      },
    });

    expect(orders).toHaveLength(1);

    expect(orders[0]?.status)
      .toBe(OrderStatus.PENDING);

    expect(
      await prisma.paymentTransaction.count({
        where: {
          orderId: orders[0]!.id,
        },
      }),
    ).toBe(0);

    expect(
      await prisma.enrollment.count({
        where: {
          userId: user.id,
          courseId: course.id,
        },
      }),
    ).toBe(0);
  }, 30000);
});
