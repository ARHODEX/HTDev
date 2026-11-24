import { describe, expect, it } from "vitest";
import { scoreOpportunity } from "./opportunity-scoring";

describe("scoreOpportunity", () => {
  it("keeps confidence lower when volumes are unavailable", () => {
    const { parts, total } = scoreOpportunity({
      volumeProvenance: "UNAVAILABLE",
      competitorCoverageCount: 0,
      dxcodeTitleHits: 0,
      longTailCount: 2,
    });
    expect(parts.confidence).toBeLessThan(70);
    expect(total).toBeGreaterThan(0);
    expect(total).toBeLessThanOrEqual(100);
  });

  it("raises gap when competitors cover and DXCode has no hits", () => {
    const weak = scoreOpportunity({
      volumeProvenance: "OBSERVED",
      competitorCoverageCount: 0,
      dxcodeTitleHits: 3,
      longTailCount: 1,
    });
    const strong = scoreOpportunity({
      volumeProvenance: "OBSERVED",
      competitorCoverageCount: 4,
      dxcodeTitleHits: 0,
      longTailCount: 6,
      searchIntent: "آموزش امنیت JWT در Flutter",
    });
    expect(strong.parts.gap).toBeGreaterThan(weak.parts.gap);
    expect(strong.total).toBeGreaterThan(weak.total);
  });

  it("uses verified volume bands when provenance is VERIFIED", () => {
    const high = scoreOpportunity({
      volumeProvenance: "VERIFIED",
      verifiedVolumeBand: "high",
      competitorCoverageCount: 1,
      dxcodeTitleHits: 0,
      longTailCount: 4,
    });
    const low = scoreOpportunity({
      volumeProvenance: "VERIFIED",
      verifiedVolumeBand: "low",
      competitorCoverageCount: 1,
      dxcodeTitleHits: 0,
      longTailCount: 4,
    });
    expect(high.parts.demand).toBeGreaterThan(low.parts.demand);
    expect(high.parts.confidence).toBeGreaterThanOrEqual(80);
  });
});
