import { describe, expect, it } from "vitest";
import {
  autonomyDecision,
  heuristicSuggestions,
  mineRouteMemory,
  normalizeAdminRoute,
  readyArticleFromJob,
  wantsAutonomousPublish,
} from "./assistant-fab.logic";

describe("assistant fab logic", () => {
  it("accepts admin paths and rejects traversal", () => {
    expect(normalizeAdminRoute("/courses/abc")).toBe("/courses/abc");
    expect(normalizeAdminRoute("/journal?tab=1")).toBe("/journal");
    expect(normalizeAdminRoute("../etc")).toBeNull();
    expect(normalizeAdminRoute("https://evil.example")).toBeNull();
  });

  it("suggests curriculum work on course routes", () => {
    const items = heuristicSuggestions("/courses/c1", "عنوان دوره");
    expect(items.some((item) => item.id === "curriculum")).toBe(true);
  });

  it("detects an explicit publish request", () => {
    expect(wantsAutonomousPublish("این مقاله را منتشر کن")).toBe(true);
    expect(wantsAutonomousPublish("عنوان را بهتر کن")).toBe(false);
  });

  it("requires QA, config, and permission before autonomy", () => {
    expect(
      autonomyDecision({ autoPublish: false, canPublish: true, readyCount: 1 }),
    ).toMatchObject({ autonomous: false });
    expect(
      autonomyDecision({ autoPublish: true, canPublish: false, readyCount: 1 }),
    ).toMatchObject({ autonomous: false });
    expect(
      autonomyDecision({ autoPublish: true, canPublish: true, readyCount: 0 }),
    ).toMatchObject({ autonomous: false });
    expect(
      autonomyDecision({ autoPublish: true, canPublish: true, readyCount: 1 }),
    ).toEqual({ autonomous: true, blockedReason: null });
  });

  it("ignores drafts that failed QA", () => {
    expect(
      readyArticleFromJob({
        id: "job",
        resultJson: {
          qa: { ok: false },
          articleId: "a",
          articleVersionHash: "h",
        },
      }),
    ).toBeNull();
    expect(
      readyArticleFromJob({
        id: "job",
        resultJson: {
          qa: { ok: true },
          articleId: "a",
          articleVersionHash: "h",
        },
      }),
    ).toEqual({
      jobId: "job",
      articleId: "a",
      contentVersionHash: "h",
    });
  });

  it("mines prior turns for the same route family", () => {
    const mined = mineRouteMemory(
      [
        {
          action: "assistant.turn",
          metadata: { route: "/courses/old" },
        },
        {
          action: "assistant.act",
          metadata: { route: "/courses/new", ok: true },
        },
        {
          action: "assistant.turn",
          metadata: { route: "/orders" },
        },
      ],
      "/courses/current",
    );
    expect(mined.priorTurns).toBe(1);
    expect(mined.priorActs).toBe(1);
  });
});
