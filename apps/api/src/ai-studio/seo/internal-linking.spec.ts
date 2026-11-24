import { describe, expect, it } from "vitest";
import {
  isValidInternalPath,
  recommendInternalLinks,
} from "./internal-linking";

describe("internal-linking", () => {
  it("validates internal URLs", () => {
    expect(isValidInternalPath("/journal/a")).toBe(true);
    expect(isValidInternalPath("https://dxcode.ir/courses/x")).toBe(true);
    expect(isValidInternalPath("https://evil.com/x")).toBe(false);
    expect(isValidInternalPath("//evil.com")).toBe(false);
  });

  it("detects broken links and orphan opportunities", () => {
    const recs = recommendInternalLinks([
      {
        url: "/courses/flutter",
        title: "دوره Flutter",
        kind: "course",
        keywords: ["flutter"],
        outboundInternal: [],
      },
      {
        url: "/journal/flutter-bloc",
        title: "Flutter BLoC",
        kind: "article",
        keywords: ["flutter", "bloc"],
        outboundInternal: ["/journal/missing-page"],
        bodyText: "flutter bloc state management",
      },
    ]);
    expect(recs.some((r) => r.isBroken)).toBe(true);
    expect(recs.some((r) => r.kind === "COURSE_TO_ARTICLE" || r.kind === "ARTICLE_TO_COURSE")).toBe(true);
  });
});
