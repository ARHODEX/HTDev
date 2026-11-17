import { describe, expect, it } from "vitest";
import type { VodCredentialEntry } from "./credential-crypto";
import { decideRenewReconcile, stripPending } from "./renew-reconcile";

const base = (): VodCredentialEntry => ({
  v: 1,
  userId: "user_aaaa_bbbb_cccc",
  sessionId: "clsessionaaaaaaaa",
  sessionToken: "vodsess_OLDOLDOLDOLDOLDOLDOLDOLDOLDOLDOLDOLDOLDOLD",
  courseId: "clcoursexxxxxxxx",
  lessonId: "cllessonxxxxxxxx",
  videoAssetId: "classetxxxxxxxxx",
  accessMode: "student",
  expiresAt: new Date(Date.now() + 60_000).toISOString(),
  issuedAt: new Date().toISOString(),
  rotationState: "ROTATION_PENDING",
  rotationId: "vodrot_aaaaaaaaaaaaaaaa",
  pendingSessionToken: "vodsess_NEWNEWNEWNEWNEWNEWNEWNEWNEWNEWNEWNEWNEWN",
  pendingExpiresAt: new Date(Date.now() + 120_000).toISOString(),
});

describe("renew reconcile (unit)", () => {
  it("commits when Nest pending matches Redis rotationId", () => {
    const d = decideRenewReconcile(base(), {
      sessionId: "clsessionaaaaaaaa",
      status: "ACTIVE",
      expiresAt: new Date().toISOString(),
      pendingRotationId: "vodrot_aaaaaaaaaaaaaaaa",
      pendingExpiresAt: new Date(Date.now() + 120_000).toISOString(),
      rotationPhase: "ROTATION_PENDING",
    });
    expect(d.action).toBe("commit");
  });

  it("clears stale when Nest pending differs (superseded)", () => {
    const d = decideRenewReconcile(base(), {
      sessionId: "clsessionaaaaaaaa",
      status: "ACTIVE",
      expiresAt: new Date().toISOString(),
      pendingRotationId: "vodrot_bbbbbbbbbbbbbbbb",
      pendingExpiresAt: new Date(Date.now() + 120_000).toISOString(),
      rotationPhase: "ROTATION_PENDING",
    });
    expect(d.action).toBe("clear_stale_and_prepare");
    expect(d.entry.pendingSessionToken).toBeUndefined();
    expect(d.entry.sessionToken).toContain("OLD");
  });

  it("promotes when Nest has no pending (possible commit)", () => {
    const d = decideRenewReconcile(base(), {
      sessionId: "clsessionaaaaaaaa",
      status: "ACTIVE",
      expiresAt: new Date().toISOString(),
      pendingRotationId: null,
      pendingExpiresAt: null,
      rotationPhase: "ACTIVE_OLD",
    });
    expect(d.action).toBe("promote_committed");
  });

  it("clears expired Nest pending", () => {
    const d = decideRenewReconcile(base(), {
      sessionId: "clsessionaaaaaaaa",
      status: "ACTIVE",
      expiresAt: new Date().toISOString(),
      pendingRotationId: "vodrot_aaaaaaaaaaaaaaaa",
      pendingExpiresAt: new Date(Date.now() - 1000).toISOString(),
      pendingExpired: true,
      rotationPhase: "PENDING_EXPIRED",
    });
    expect(d.action).toBe("clear_stale_and_prepare");
  });

  it("stripPending keeps old token only", () => {
    const s = stripPending(base());
    expect(s.sessionToken).toContain("OLD");
    expect(s.pendingSessionToken).toBeUndefined();
    expect(s.rotationId).toBeUndefined();
  });
});
