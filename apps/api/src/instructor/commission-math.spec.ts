import { describe, expect, it } from "vitest";
import { splitOrderCommission } from "./commission-math";

describe("splitOrderCommission", () => {
  it("splits 1_000_000 at 93% with remainder to platform", () => {
    const split = splitOrderCommission({
      orderAmountToman: 1_000_000,
      instructorCommissionBps: 9300,
    });
    expect(split.instructorShareToman.toNumber()).toBe(930_000);
    expect(split.platformShareToman.toNumber()).toBe(70_000);
    expect(
      split.instructorShareToman
        .plus(split.platformShareToman)
        .toNumber(),
    ).toBe(1_000_000);
    expect(split.instructorCommissionBps).toBe(9300);
    expect(split.platformCommissionBps).toBe(700);
  });

  it("gives all to platform when bps is 0", () => {
    const split = splitOrderCommission({
      orderAmountToman: 50_000,
      instructorCommissionBps: 0,
    });
    expect(split.instructorShareToman.toNumber()).toBe(0);
    expect(split.platformShareToman.toNumber()).toBe(50_000);
  });

  it("handles non-divisible amounts without floating error", () => {
    const split = splitOrderCommission({
      orderAmountToman: 100,
      instructorCommissionBps: 9300,
    });
    expect(split.instructorShareToman.toNumber()).toBe(93);
    expect(split.platformShareToman.toNumber()).toBe(7);
  });

  it("rejects invalid bps", () => {
    expect(() =>
      splitOrderCommission({ orderAmountToman: 10, instructorCommissionBps: -1 }),
    ).toThrow();
    expect(() =>
      splitOrderCommission({
        orderAmountToman: 10,
        instructorCommissionBps: 10001,
      }),
    ).toThrow();
  });
});
