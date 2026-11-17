import type { VodCredentialEntry } from "./credential-crypto";
import { putCredential } from "./credential-store";
import { nestVodFetch } from "./nest-client";

export type NestRenewStatus = {
  sessionId: string;
  status: string;
  expiresAt: string;
  pendingRotationId: string | null;
  pendingExpiresAt: string | null;
  pendingExpired?: boolean;
  rotationPhase: string;
};

export type ReconcileDecision =
  | { action: "commit"; entry: VodCredentialEntry }
  | { action: "promote_committed"; entry: VodCredentialEntry }
  | { action: "clear_stale_and_prepare"; entry: VodCredentialEntry }
  | { action: "prepare"; entry: VodCredentialEntry };

/**
 * Reconcile Redis pending rotation against Nest renew status (M-H1-1).
 * Nest pendingRotationId is authoritative for which rotation may commit.
 */
export function decideRenewReconcile(
  entry: VodCredentialEntry,
  status: NestRenewStatus,
): ReconcileDecision {
  const hasPending =
    entry.rotationState === "ROTATION_PENDING" &&
    Boolean(entry.rotationId) &&
    Boolean(entry.pendingSessionToken);

  if (!hasPending) {
    return { action: "prepare", entry };
  }

  const nestPending = status.pendingRotationId;

  // Nest still expects this rotation → safe to commit.
  if (nestPending && nestPending === entry.rotationId) {
    if (status.pendingExpired) {
      return {
        action: "clear_stale_and_prepare",
        entry: stripPending(entry),
      };
    }
    return { action: "commit", entry };
  }

  // Nest has no pending — maybe already committed to our pending token.
  if (!nestPending) {
    return { action: "promote_committed", entry };
  }

  // Nest pending is a different rotationId → Redis stale / superseded.
  return {
    action: "clear_stale_and_prepare",
    entry: stripPending(entry),
  };
}

export function stripPending(entry: VodCredentialEntry): VodCredentialEntry {
  return {
    ...entry,
    rotationState: "ACTIVE",
    rotationId: undefined,
    pendingSessionToken: undefined,
    pendingExpiresAt: undefined,
  };
}

export async function fetchRenewStatus(
  appToken: string,
  sessionId: string,
): Promise<{ ok: true; status: NestRenewStatus } | { ok: false; status: number; body: Record<string, unknown> }> {
  const res = await nestVodFetch(
    appToken,
    `/vod/playback-sessions/${encodeURIComponent(sessionId)}/renew/status`,
    { method: "GET" },
  );
  if (!res.ok) {
    return { ok: false, status: res.status, body: res.body };
  }
  return { ok: true, status: res.body as unknown as NestRenewStatus };
}

/** Persist stripped entry (old credential only) after supersede detection. */
export async function persistStrippedPending(
  entry: VodCredentialEntry,
): Promise<VodCredentialEntry> {
  const next = stripPending(entry);
  await putCredential(next);
  return next;
}

export function nestBodyCode(body: Record<string, unknown>): string | null {
  if (typeof body.code === "string") return body.code;
  if (body.message && typeof body.message === "object" && body.message !== null) {
    const m = body.message as { code?: unknown };
    if (typeof m.code === "string") return m.code;
  }
  return null;
}
