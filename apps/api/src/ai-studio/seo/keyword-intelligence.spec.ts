import { describe, expect, it } from "vitest";
import {
  classifySearchIntent,
  clusterKeywords,
  normalizeAndDeduplicate,
  normalizeKeywordText,
  provenanceForSource,
} from "./keyword-intelligence";

describe("keyword-intelligence", () => {
  it("normalizes Persian yeh/keh and whitespace", () => {
    expect(normalizeKeywordText("  آموزش  JWT  ")).toBe("آموزش jwt");
  });

  it("deduplicates and prefers verified source over AI", () => {
    const out = normalizeAndDeduplicate([
      { text: "آموزش JWT", source: "AI_SUGGESTED", confidence: 90 },
      { text: "آموزش jwt", source: "GOOGLE_SEARCH_CONSOLE", confidence: 70 },
    ]);
    expect(out).toHaveLength(1);
    expect(out[0]!.source).toBe("GOOGLE_SEARCH_CONSOLE");
    expect(out[0]!.provenance).toBe("VERIFIED");
  });

  it("never maps AI_SUGGESTED to VERIFIED provenance", () => {
    expect(provenanceForSource("AI_SUGGESTED")).toBe("AI_SUGGESTED");
    expect(provenanceForSource("GOOGLE_SEARCH_CONSOLE")).toBe("VERIFIED");
    expect(provenanceForSource("COMPETITOR_OBSERVED")).toBe("OBSERVED");
    expect(provenanceForSource("SITE_OBSERVED")).toBe("OBSERVED");
  });

  it("classifies search intent", () => {
    expect(classifySearchIntent("آموزش flutter state management")).toBe(
      "INFORMATIONAL",
    );
    expect(classifySearchIntent("خرید دوره پایتون")).toBe("TRANSACTIONAL");
    expect(classifySearchIntent("بهترین دوره امنیت")).toBe("COMMERCIAL");
    expect(classifySearchIntent("ورود dxcode")).toBe("NAVIGATIONAL");
  });

  it("clusters related keywords by stem", () => {
    const kws = normalizeAndDeduplicate([
      { text: "آموزش flutter", source: "MANUAL" },
      { text: "آموزش flutter state management", source: "AI_SUGGESTED" },
      { text: "آموزش python numpy", source: "COMPETITOR_OBSERVED" },
    ]);
    const clusters = clusterKeywords(kws);
    expect(clusters.length).toBeGreaterThanOrEqual(2);
    expect(clusters.some((c) => c.domain === "flutter")).toBe(true);
  });
});
