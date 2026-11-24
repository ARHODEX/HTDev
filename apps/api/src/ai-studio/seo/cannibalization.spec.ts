import { describe, expect, it } from "vitest";
import { detectCannibalization } from "./cannibalization";

describe("cannibalization", () => {
  it("detects duplicate keyword targeting", () => {
    const findings = detectCannibalization([
      {
        url: "/journal/jwt-1",
        title: "آموزش JWT",
        h1: "آموزش JWT",
        assignedKeywords: ["آموزش JWT"],
        kind: "article",
      },
      {
        url: "/journal/jwt-2",
        title: "JWT در عمل",
        h1: "آموزش JWT",
        assignedKeywords: ["آموزش JWT"],
        kind: "article",
      },
    ]);
    expect(findings.some((f) => f.affectedUrls.length >= 2)).toBe(true);
    expect(findings[0]!.recommendedAction).toMatch(/Human|تأیید|Differentiate|consolidat/i);
  });

  it("flags article vs course conflict", () => {
    const findings = detectCannibalization([
      {
        url: "/journal/flutter-bloc",
        title: "Flutter BLoC",
        assignedKeywords: ["flutter bloc"],
        kind: "article",
      },
      {
        url: "/courses/flutter-bloc",
        title: "دوره Flutter BLoC",
        assignedKeywords: ["flutter bloc"],
        kind: "course",
      },
    ]);
    expect(findings.some((f) => f.severity === "HIGH")).toBe(true);
  });

  it("avoids false positives on unrelated pages", () => {
    const findings = detectCannibalization([
      {
        url: "/a",
        title: "آموزش Python",
        h1: "پایتون",
        bodyExcerpt: "numpy pandas data",
        kind: "article",
      },
      {
        url: "/b",
        title: "امنیت شبکه",
        h1: "فایروال",
        bodyExcerpt: "tcp udp firewall dns",
        kind: "article",
      },
    ]);
    expect(findings.filter((f) => f.evidence.matchType === "intent_overlap")).toHaveLength(0);
  });
});
