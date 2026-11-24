import { describe, expect, it } from "vitest";
import {
  selectWeeklyProposals,
  seedCandidatesFromGaps,
} from "./microlearning-strategy";

describe("microlearning-strategy", () => {
  it("selects top 3 dynamically not forced per domain", () => {
    const candidates = seedCandidatesFromGaps([
      {
        topic: "flutter riverpod",
        domain: "flutter",
        gapKind: "MISSING_TOPIC",
        competitorEvidence: [{ url: "https://sabzlearn.ir/a", title: "riverpod" }],
      },
      {
        topic: "flutter bloc testing",
        domain: "flutter",
        gapKind: "MICROLEARNING",
        competitorEvidence: [{ url: "https://7learn.com/b", title: "bloc" }],
      },
      {
        topic: "python pandas groupby",
        domain: "python",
        gapKind: "LONG_TAIL",
        competitorEvidence: [{ url: "https://codeyad.com/c", title: "pandas" }],
      },
      {
        topic: "owasp xss",
        domain: "security",
        gapKind: "MISSING_BEGINNER",
        competitorEvidence: [],
      },
      {
        topic: "dns ttl",
        domain: "networking",
        gapKind: "MICROLEARNING",
        competitorEvidence: [{ url: "https://mongard.ir/d", title: "dns" }],
      },
    ]);
    const week = selectWeeklyProposals(candidates, 3);
    expect(week).toHaveLength(3);
    expect(week.every((p) => p.estimatedReadingMin > 0)).toBe(true);
    expect(week.every((p) => p.scoring.volumeStatus === "UNAVAILABLE")).toBe(true);
  });
});
