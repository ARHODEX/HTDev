import {
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  OrderStatus,
  PaymentProvider,
  Prisma,
} from "@zharfa/database";

import {
  reserveCheckoutOrder,
} from "./checkout-reservation";

const input = {
  userId: "synthetic-user",
  courseId: "synthetic-course",
  paymentProvider: PaymentProvider.ZARINPAL,
  amountToman: new Prisma.Decimal(10000),
  listPriceToman: new Prisma.Decimal(10000),
  currency: "IRT",
};

function fixture() {
  const calls: string[] = [];

  const queryRaw = vi.fn(async () => {
    calls.push("lock");
    return [{ locked: 1 }];
  });

  const findFirst = vi.fn(async (): Promise<unknown> => {
    calls.push("existing-order");
    return null;
  });

  const findUnique = vi.fn(async (): Promise<unknown> => {
    calls.push("enrollment");
    return null;
  });

  const create = vi.fn(async (args) => {
    calls.push("create-order");

    return {
      id: "synthetic-order",
      ...args.data,
    };
  });

  const db = {
    $queryRaw: queryRaw,
    order: {
      findFirst,
      create,
    },
    enrollment: {
      findUnique,
    },
  } as unknown as Prisma.TransactionClient;

  return {
    db,
    calls,
    queryRaw,
    findFirst,
    findUnique,
    create,
  };
}

describe("Checkout reservation security", () => {
  it("acquires the database lock before checking and creating an order", async () => {
    const f = fixture();

    await reserveCheckoutOrder(f.db, input);

    expect(f.calls).toEqual([
      "lock",
      "existing-order",
      "enrollment",
      "create-order",
    ]);
  });

  it("restricts duplicate checks to the same user and course", async () => {
    const f = fixture();

    await reserveCheckoutOrder(f.db, input);

    expect(f.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: input.userId,
          courseId: input.courseId,
          status: {
            in: [
              OrderStatus.PENDING,
              OrderStatus.AWAITING_GATEWAY,
              OrderStatus.PAID,
            ],
          },
        },
      }),
    );
  });

  it.each([
    OrderStatus.PENDING,
    OrderStatus.AWAITING_GATEWAY,
    OrderStatus.PAID,
  ])("rejects existing order with status %s", async (status) => {
    const f = fixture();

    f.findFirst.mockResolvedValue({
      id: "existing-order",
      status,
    });

    await expect(
      reserveCheckoutOrder(f.db, input),
    ).rejects.toMatchObject({
      status: 409,
      response: expect.objectContaining({
        code: "CHECKOUT_ALREADY_EXISTS",
        orderId: "existing-order",
        orderStatus: status,
      }),
    });

    expect(f.create).not.toHaveBeenCalled();
  });

  it("rejects duplicate entitlement", async () => {
    const f = fixture();

    f.findUnique.mockResolvedValue({
      id: "existing-enrollment",
    });

    await expect(
      reserveCheckoutOrder(f.db, input),
    ).rejects.toMatchObject({
      status: 409,
    });

    expect(f.create).not.toHaveBeenCalled();
  });

  it("fails closed when database locking fails", async () => {
    const f = fixture();

    f.queryRaw.mockRejectedValue(
      new Error("Synthetic lock failure"),
    );

    await expect(
      reserveCheckoutOrder(f.db, input),
    ).rejects.toThrow(
      "Synthetic lock failure",
    );

    expect(f.findFirst).not.toHaveBeenCalled();
    expect(f.create).not.toHaveBeenCalled();
  });

  it("creates only PENDING reservations", async () => {
    const f = fixture();

    await reserveCheckoutOrder(f.db, {
      ...input,
      status: OrderStatus.PAID,
    });

    expect(f.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        status: OrderStatus.PENDING,
      }),
    });
  });
});
