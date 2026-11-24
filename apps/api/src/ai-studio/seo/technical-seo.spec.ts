import { describe, expect, it } from "vitest";
import {
  analyzePageTechnical,
  assertAuditUrlAllowed,
  detectDuplicateMeta,
  scoreTechnicalAudit,
} from "./technical-seo";

describe("technical-seo", () => {
  it("blocks non-dxcode audit targets (SSRF)", () => {
    expect(assertAuditUrlAllowed("https://evil.com/").ok).toBe(false);
    expect(assertAuditUrlAllowed("http://dxcode.ir/").ok).toBe(false);
    expect(assertAuditUrlAllowed("https://dxcode.ir/journal/a").ok).toBe(true);
  });

  it("extracts metadata issues and scores from rules", () => {
    const findings = analyzePageTechnical({
      url: "https://dxcode.ir/",
      status: 200,
      html: "<html><head></head><body><h1>A</h1><h1>B</h1><img src=x></body></html>",
      responseMs: 4000,
    });
    expect(findings.some((f) => f.code === "MISSING_TITLE")).toBe(true);
    expect(findings.some((f) => f.code === "MISSING_H1" || f.code === "MULTIPLE_H1")).toBe(true);
    const scored = scoreTechnicalAudit(findings);
    expect(scored.rulesVersion).toBe("wave18-v1");
    expect(scored.score).toBeLessThan(100);
  });

  it("detects duplicate titles", () => {
    const dups = detectDuplicateMeta([
      { url: "/a", title: "Same", description: "d1" },
      { url: "/b", title: "Same", description: "d2" },
    ]);
    expect(dups.some((f) => f.code === "DUPLICATE_TITLE")).toBe(true);
  });
});
