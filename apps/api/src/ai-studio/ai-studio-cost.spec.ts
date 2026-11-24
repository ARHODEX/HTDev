import { describe, expect, it } from "vitest";
import {
  estimateCostUsd,
  xaiPriceUnitsToUsdPerMillion,
} from "./ai-studio-cost";

describe("ai-studio-cost", () => {
  it("converts xAI price units to USD per million", () => {
    expect(xaiPriceUnitsToUsdPerMillion(12500)).toBeCloseTo(0.0125);
    expect(xaiPriceUnitsToUsdPerMillion(null)).toBeNull();
  });

  it("estimates cost from token counts", () => {
    const cost = estimateCostUsd({
      promptTokens: 1_000_000,
      completionTokens: 500_000,
      promptPricePerMillionUsd: 2,
      completionPricePerMillionUsd: 6,
    });
    expect(cost).toBeCloseTo(2 + 3);
  });

  it("returns 0 when prices unknown", () => {
    expect(
      estimateCostUsd({
        promptTokens: 100,
        completionTokens: 100,
      }),
    ).toBe(0);
  });
});
