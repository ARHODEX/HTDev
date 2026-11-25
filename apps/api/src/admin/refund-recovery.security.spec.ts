import { describe, expect, it, vi } from "vitest";
import { OrderStatus } from "@zharfa/database";
import { AdminService } from "./admin.service";

function setup() {
  const order = {
    id: "test-order",
    status: OrderStatus.REFUNDED,
    userId: "test-student",
    courseId: "test-course",
  };

  const revoke = vi.fn().mockResolvedValue({
    performed: true,
    sessionsRevoked: 1,
  });

  const reverse = vi.fn().mockResolvedValue({
    created: true,
  });

  const getOrder = vi.fn().mockResolvedValue(order);

  const service = Object.assign(
    Object.create(AdminService.prototype),
    {
      prisma: {
        order: {
          findUnique: vi.fn().mockResolvedValue(order),
        },
      },
      courseEntitlement: {
        applyRefundAccessRevocation: revoke,
      },
      instructorFinance: {
        reverseForRefund: reverse,
      },
      getOrder,
    },
  ) as AdminService;

  const run = () => service.updateOrderStatus(
    "test-owner",
    order.id,
    OrderStatus.REFUNDED,
  );

  return { run, revoke, reverse, getOrder };
}

describe("Refund recovery security", () => {
  it("retries revocation for an already refunded order", async () => {
    const { run, revoke, reverse, getOrder } = setup();

    await run();

    expect(revoke).toHaveBeenCalledWith({
      orderId: "test-order",
      actorId: "test-owner",
    });

    expect(reverse).toHaveBeenCalledWith("test-order");
    expect(getOrder).toHaveBeenCalledTimes(1);
  });

  it("does not report success when revocation fails", async () => {
    const { run, revoke, getOrder } = setup();

    revoke.mockRejectedValueOnce(
      new Error("Simulated database failure"),
    );

    await expect(run()).rejects.toThrow(
      "Simulated database failure",
    );

    expect(getOrder).not.toHaveBeenCalled();
  });

  it("recovers after a temporary revocation failure", async () => {
    const { run, revoke, reverse } = setup();

    revoke.mockRejectedValueOnce(
      new Error("Temporary failure"),
    );

    await expect(run()).rejects.toThrow();

    await expect(run()).resolves.toBeDefined();

    expect(revoke).toHaveBeenCalledTimes(2);
    expect(reverse).toHaveBeenCalledTimes(1);
  });

  it("recovers after a temporary ledger failure", async () => {
    const { run, reverse, getOrder } = setup();

    reverse.mockRejectedValueOnce(
      new Error("Temporary ledger failure"),
    );

    await expect(run()).rejects.toThrow();
    expect(getOrder).not.toHaveBeenCalled();

    await expect(run()).resolves.toBeDefined();

    expect(reverse).toHaveBeenCalledTimes(2);
    expect(getOrder).toHaveBeenCalledTimes(1);
  });

  it("accepts an already applied revocation", async () => {
    const { run, revoke, reverse } = setup();

    revoke.mockResolvedValueOnce({
      performed: false,
      skippedReason: "already_applied",
      sessionsRevoked: 0,
    });

    await expect(run()).resolves.toBeDefined();

    expect(reverse).toHaveBeenCalledTimes(1);
  });
});
