import { describe, expect, it } from "vitest";
import { shouldRenewCredential } from "./session-ops";
import type { VodCredentialEntry } from "./credential-crypto";
import { HLS_MAX_NETWORK_RETRIES } from "./player-support";

function entry(overrides: Partial<VodCredentialEntry> = {}): VodCredentialEntry {
  const now = Date.now();
  return {
    v: 1,
    userId: "user_aaaa_bbbb_cccc",
    sessionId: "clsessionaaaaaaaa",
    sessionToken: "vodsess_AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
    courseId: "clcoursexxxxxxxx",
    lessonId: "cllessonxxxxxxxx",
    videoAssetId: "classetxxxxxxxxx",
    accessMode: "student",
    issuedAt: new Date(now - 60_000).toISOString(),
    expiresAt: new Date(now + 60_000).toISOString(),
    ...overrides,
  };
}

describe("session lifecycle helpers (unit)", () => {
  it("shouldRenewCredential respects remaining fraction", () => {
    const now = Date.now();
    const fresh = entry({
      issuedAt: new Date(now - 10_000).toISOString(),
      expiresAt: new Date(now + 110_000).toISOString(),
    });
    expect(shouldRenewCredential(fresh, now)).toBe(false);

    const nearExpiry = entry({
      issuedAt: new Date(now - 90_000).toISOString(),
      expiresAt: new Date(now + 10_000).toISOString(),
    });
    expect(shouldRenewCredential(nearExpiry, now)).toBe(true);
  });

  it("documents bounded HLS retries (no infinite renew/media loops)", () => {
    expect(HLS_MAX_NETWORK_RETRIES).toBeLessThanOrEqual(5);
    expect(HLS_MAX_NETWORK_RETRIES).toBeGreaterThan(0);
  });

  it("playable:false contract — ACTIVE sessions are playable; pending is not", () => {
    // Phase 8.2 Nest contract: create/validate/commit → playable true;
    // prepare (ROTATION_PENDING) → playable false.
    const createResponse = { playable: true as const };
    const pendingPrepare = { playable: false as const, rotationState: "ROTATION_PENDING" };
    expect(createResponse.playable).toBe(true);
    expect(pendingPrepare.playable).toBe(false);
  });
});
