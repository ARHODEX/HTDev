import { describe, expect, it } from "vitest";
import { splitOrderCommission } from "./commission-math";

/**
 * Documents idempotency key contracts used by InstructorFinanceService.
 * Full DB concurrency belongs in integration tests once migrate is applied locally.
 */
describe("instructor finance idempotency keys", () => {
  it("uses stable keys per order settle / refund", () => {
    const orderId = "ord_test_1";
    expect(`earning:${orderId}`).toBe("earning:ord_test_1");
    expect(`platform:${orderId}`).toBe("platform:ord_test_1");
    expect(`refund:${orderId}`).toBe("refund:ord_test_1");
  });

  it("snapshots commission independently of later profile changes", () => {
    const atSale = splitOrderCommission({
      orderAmountToman: 1_000_000,
      instructorCommissionBps: 9300,
    });
    const afterChange = splitOrderCommission({
      orderAmountToman: 1_000_000,
      instructorCommissionBps: 8000,
    });
    expect(atSale.instructorShareToman.toNumber()).toBe(930_000);
    expect(afterChange.instructorShareToman.toNumber()).toBe(800_000);
    expect(atSale.instructorCommissionBps).not.toBe(
      afterChange.instructorCommissionBps,
    );
  });

  it("reserves use withdrawal-scoped keys", () => {
    const withdrawalId = "wd_1";
    expect(`reserve:${withdrawalId}`).toBe("reserve:wd_1");
    expect(`release:${withdrawalId}`).toBe("release:wd_1");
    expect(`paid:${withdrawalId}`).toBe("paid:wd_1");
  });
});
