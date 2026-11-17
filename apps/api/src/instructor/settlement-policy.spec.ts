import { describe, expect, it } from "vitest";
import {
  assertImmediateSettlementOnly,
  isImmediateSettlement,
} from "./settlement-policy";

describe("settlement policy", () => {
  it("allows only settlementDays=0", () => {
    expect(isImmediateSettlement(0)).toBe(true);
    expect(isImmediateSettlement(7)).toBe(false);
    expect(() => assertImmediateSettlementOnly(0)).not.toThrow();
    expect(() => assertImmediateSettlementOnly(3)).toThrow(
      /SETTLEMENT_DAYS_UNSUPPORTED/,
    );
  });
});
