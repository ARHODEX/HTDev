import { describe, expect, it } from "vitest";
import { buildTopicAuthorityMap } from "./topic-authority";

describe("topic-authority", () => {
  it("marks missing clusters and defines score as internal", () => {
    const nodes = buildTopicAuthorityMap(
      [
        {
          url: "/journal/flutter-intro",
          title: "آموزش Flutter",
          kind: "article",
          text: "flutter basics widgets",
        },
      ],
      [
        {
          url: "https://sabzlearn.ir/python",
          title: "آموزش python numpy",
          domain: "sabzlearn.ir",
        },
      ],
    );
    const flutter = nodes.find((n) => n.slug === "flutter-fundamentals");
    expect(flutter).toBeTruthy();
    expect(flutter!.authorityScore).toBeGreaterThan(0);
    expect(flutter!.evidence.scoreDefinition).toMatch(/Not a Google/i);

    const numpy = nodes.find((n) => n.slug === "numpy");
    expect(numpy!.coverageLabel === "MISSING" || numpy!.authorityScore === 0).toBe(true);
    expect(numpy!.competitorCoverage.length).toBeGreaterThan(0);
  });
});
