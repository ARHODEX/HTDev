import { describe, expect, it, vi } from "vitest";
import {
  decideCreateOutcomeAdoption,
  mapCreateBodyToSession,
  parseSessionId,
  processPlaybackSessionCreateResponse,
  type ProcessCreateResult,
} from "./playback-session-create";

function validBody(over: Record<string, unknown> = {}) {
  return {
    sessionId: "clsessionorphan01ab",
    expiresAt: new Date(Date.now() + 60_000).toISOString(),
    courseId: "course1",
    lessonId: "lesson1",
    videoAssetId: "asset1",
    accessMode: "student",
    playable: true,
    encryption: "hls-aes-128",
    ...over,
  };
}

describe("playback-session-create (M-83-4)", () => {
  it("parseSessionId rejects short or non-string ids", () => {
    expect(parseSessionId("short")).toBeNull();
    expect(parseSessionId(null)).toBeNull();
    expect(parseSessionId("clsessionorphan01ab")).toBe("clsessionorphan01ab");
  });

  it("mapCreateBodyToSession requires grounded fields", () => {
    expect(mapCreateBodyToSession(validBody())).toMatchObject({
      sessionId: "clsessionorphan01ab",
      playable: true,
    });
    expect(mapCreateBodyToSession(validBody({ sessionId: "x" }))).toBeNull();
  });

  it("parses successful create before honouring cancel — then revokes", async () => {
    const revoke = vi.fn();
    let resolveJson: (v: unknown) => void = () => undefined;
    const jsonPromise = new Promise((resolve) => {
      resolveJson = resolve;
    });

    const pending = processPlaybackSessionCreateResponse({
      res: {
        ok: true,
        json: () => jsonPromise,
      },
      isStale: () => true,
      revokeSession: revoke,
    });

    // Cancel is already true before JSON resolves (pre-parse cancel window).
    resolveJson(validBody());
    const outcome = await pending;
    expect(outcome.kind).toBe("stale");
    expect(revoke).toHaveBeenCalledExactlyOnceWith("clsessionorphan01ab");
  });

  it("revokes when cancelled immediately after JSON parse", async () => {
    const revoke = vi.fn();
    let stale = false;
    const outcome = await processPlaybackSessionCreateResponse({
      res: {
        ok: true,
        json: async () => {
          stale = true; // flip during/after parse
          return validBody();
        },
      },
      isStale: () => stale,
      revokeSession: revoke,
    });
    expect(outcome.kind).toBe("stale");
    expect(revoke).toHaveBeenCalledExactlyOnceWith("clsessionorphan01ab");
  });

  it("adopts when generation remains current", async () => {
    const revoke = vi.fn();
    const outcome = await processPlaybackSessionCreateResponse({
      res: { ok: true, json: async () => validBody() },
      isStale: () => false,
      revokeSession: revoke,
    });
    expect(outcome.kind).toBe("ready");
    if (outcome.kind === "ready") {
      expect(outcome.session.sessionId).toBe("clsessionorphan01ab");
    }
    expect(revoke).not.toHaveBeenCalled();
  });

  it("does not adopt or invent revoke on malformed success body", async () => {
    const revoke = vi.fn();
    const outcome = await processPlaybackSessionCreateResponse({
      res: { ok: true, json: async () => ({ playable: true }) },
      isStale: () => false,
      revokeSession: revoke,
    });
    expect(outcome.kind).toBe("error");
    expect(revoke).not.toHaveBeenCalled();
  });

  it("revokes unplayable sessions without adopting", async () => {
    const revoke = vi.fn();
    const outcome = await processPlaybackSessionCreateResponse({
      res: { ok: true, json: async () => validBody({ playable: false }) },
      isStale: () => false,
      revokeSession: revoke,
    });
    expect(outcome.kind).toBe("unplayable");
    expect(revoke).toHaveBeenCalledExactlyOnceWith("clsessionorphan01ab");
  });

  it("non-ok response does not revoke when stale", async () => {
    const revoke = vi.fn();
    const outcome = await processPlaybackSessionCreateResponse({
      res: { ok: false, json: async () => validBody() },
      isStale: () => true,
      revokeSession: revoke,
    });
    expect(outcome.kind).toBe("stale");
    expect(revoke).not.toHaveBeenCalled();
  });

  it("revoke transport failure must not reject the process promise", async () => {
    const outcome = await processPlaybackSessionCreateResponse({
      res: { ok: true, json: async () => validBody() },
      isStale: () => true,
      revokeSession: () => {
        throw new Error("transport down");
      },
    });
    // Caller wraps revoke in fire-and-forget; helper itself should not throw if revoke throws.
    // Document: hook uses fireRevokePlaybackSession which catches. Here we assert process still settles.
    expect(outcome.kind).toBe("stale");
  });
});

describe("decideCreateOutcomeAdoption (M-85-A)", () => {
  const readyOutcome: ProcessCreateResult = {
    kind: "ready",
    session: {
      sessionId: "clsessionorphan01ab",
      expiresAt: new Date().toISOString(),
      courseId: "c1",
      lessonId: "l1",
      videoAssetId: "a1",
      accessMode: "student",
      playable: true,
      encryption: "hls-aes-128",
    },
  };

  it("adopts ready outcome only when still current", () => {
    const revoke = vi.fn();
    const decision = decideCreateOutcomeAdoption({
      outcome: readyOutcome,
      isStale: () => false,
      revokeSession: revoke,
    });
    expect(decision).toEqual({
      action: "adopt",
      session: readyOutcome.session,
    });
    expect(revoke).not.toHaveBeenCalled();
  });

  it("revokes and ignores ready outcome that became stale after helper return", () => {
    const revoke = vi.fn();
    const decision = decideCreateOutcomeAdoption({
      outcome: readyOutcome,
      isStale: () => true,
      revokeSession: revoke,
    });
    expect(decision).toEqual({ action: "ignore" });
    expect(revoke).toHaveBeenCalledExactlyOnceWith("clsessionorphan01ab");
  });

  it("ignores stale error/unplayable without inventing revoke for error", () => {
    const revoke = vi.fn();
    expect(
      decideCreateOutcomeAdoption({
        outcome: { kind: "error", message: "x" },
        isStale: () => true,
        revokeSession: revoke,
      }),
    ).toEqual({ action: "ignore" });
    expect(revoke).not.toHaveBeenCalled();

    expect(
      decideCreateOutcomeAdoption({
        outcome: {
          kind: "unplayable",
          reason: "r",
          sessionId: "clsessionorphan01ab",
        },
        isStale: () => true,
        revokeSession: revoke,
      }),
    ).toEqual({ action: "ignore" });
    // Already revoked inside process helper — adoption fence must not double-invent.
    expect(revoke).not.toHaveBeenCalled();
  });

  it("surfaces error/unplayable only when current", () => {
    expect(
      decideCreateOutcomeAdoption({
        outcome: { kind: "error", message: "fail" },
        isStale: () => false,
        revokeSession: vi.fn(),
      }),
    ).toEqual({ action: "surface-error", message: "fail" });

    expect(
      decideCreateOutcomeAdoption({
        outcome: {
          kind: "unplayable",
          reason: "wait",
          sessionId: "clsessionorphan01ab",
        },
        isStale: () => false,
        revokeSession: vi.fn(),
      }),
    ).toEqual({ action: "surface-unplayable", reason: "wait" });
  });
});
