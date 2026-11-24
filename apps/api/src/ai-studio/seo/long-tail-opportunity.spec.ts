import { describe, expect, it } from "vitest";
import { scoreLongTailOpportunity } from "./long-tail-opportunity";

describe("long-tail-opportunity", () => {
  it("scores without inventing volume and marks UNAVAILABLE", () => {
    const r = scoreLongTailOpportunity(
      {
        keyword: "آموزش jwt در flutter",
        relevance: 80,
        microlearningSuitability: 85,
        searchIntent: "INFORMATIONAL",
        competitorCoverageCount: 2,
        dxcodeCoverageCount: 0,
        productionEffort: 30,
        internalLinkPotential: 70,
        verifiedGoogleAvailable: false,
        evidenceConfidence: 55,
      },
      ["flutter security", "secure storage"],
    );
    expect(r.volumeStatus).toBe("UNAVAILABLE");
    expect(r.estimatesAreModelGenerated).toBe(true);
    expect(r.opportunityScore).toBeGreaterThan(50);
    expect(r.priority).toMatch(/^P[0-3]$/);
  });
});
