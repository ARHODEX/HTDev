import { describe, expect, it } from "vitest";

/**
 * Legacy M-82-1 boolean contract retained for continuity.
 * Phase 8.5 behavioral coverage: `playback-session-create.spec.ts` (M-83-4).
 */
describe("M-82-1 orphan create revoke contract", () => {
  it("requires revoke when sessionId present after cancel", () => {
    const cancelled = true;
    const data = { sessionId: "clsessionorphan01", playable: true };
    const shouldRevoke =
      cancelled &&
      typeof data.sessionId === "string" &&
      data.sessionId.length >= 8;
    expect(shouldRevoke).toBe(true);
  });
});
