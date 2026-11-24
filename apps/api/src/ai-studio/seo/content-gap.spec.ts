import { describe, expect, it } from "vitest";
import { analyzeContentGaps } from "./content-gap";

describe("content-gap", () => {
  it("finds missing competitor topics for DXCode", () => {
    const gaps = analyzeContentGaps([
      {
        owner: "competitor",
        competitorDomain: "sabzlearn.ir",
        url: "https://sabzlearn.ir/flutter-bloc",
        title: "آموزش Flutter BLoC از صفر",
        headings: ["مقدمه BLoC", "مثال عملی Flutter BLoC"],
      },
      {
        owner: "dxcode",
        url: "/journal/python-intro",
        title: "آموزش پایتون برای مبتدیان",
      },
    ]);
    expect(gaps.some((g) => g.domain === "flutter")).toBe(true);
    expect(gaps.every((g) => g.competitorEvidence.length > 0 || g.dxcodeEvidence.length > 0)).toBe(true);
  });

  it("does not invent traffic metrics", () => {
    const gaps = analyzeContentGaps([
      {
        owner: "competitor",
        url: "https://7learn.com/python",
        title: "آموزش python numpy",
        competitorDomain: "7learn.com",
      },
    ]);
    const blob = JSON.stringify(gaps);
    expect(blob).not.toMatch(/searchVolume|backlinks|ranking|cpc/i);
  });
});
