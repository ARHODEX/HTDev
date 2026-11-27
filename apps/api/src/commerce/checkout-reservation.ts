import {
  ConflictException,
} from "@nestjs/common";

import {
  OrderStatus,
  Prisma,
} from "@zharfa/database";

export async function reserveCheckoutOrder(
  db: Prisma.TransactionClient,
  data: Prisma.OrderUncheckedCreateInput,
) {
  const userId = data.userId;
  const courseId = data.courseId;

  /*
   * Serialize checkout reservations across API
   * processes using a transaction-scoped PostgreSQL lock.
   */
  await db.$queryRaw`
    SELECT 1 AS locked
    FROM pg_advisory_xact_lock(
      hashtext(${userId}),
      hashtext(${courseId})
    )
  `;

  const existing = await db.order.findFirst({
    where: {
      userId,
      courseId,
      status: {
        in: [
          OrderStatus.PENDING,
          OrderStatus.AWAITING_GATEWAY,
          OrderStatus.PAID,
        ],
      },
    },
    select: {
      id: true,
      status: true,
    },
  });

  if (existing) {
    throw new ConflictException({
      statusCode: 409,
      code: "CHECKOUT_ALREADY_EXISTS",
      message:
        "برای این دوره سفارش فعال یا پرداخت‌شده دارید. ابتدا وضعیت سفارش قبلی را بررسی کنید.",
      orderId: existing.id,
      orderStatus: existing.status,
    });
  }

  const enrollment = await db.enrollment.findUnique({
    where: {
      userId_courseId: {
        userId,
        courseId,
      },
    },
  });

  if (enrollment && !enrollment.revokedAt) {
    throw new ConflictException(
      "قبلاً به این دوره دسترسی دارید.",
    );
  }

  return db.order.create({
    data: {
      ...data,
      status: OrderStatus.PENDING,
    },
  });
}
