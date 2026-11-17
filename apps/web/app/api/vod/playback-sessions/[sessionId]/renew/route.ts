import { NextResponse } from "next/server";
import { requireAppSession, requireSameOrigin } from "../../../../../../lib/vod/bff-auth";
import { mapNestError, vodError } from "../../../../../../lib/vod/bff-errors";
import {
  clearLegacyVodCredentialCookie,
  getCredential,
  putCredential,
} from "../../../../../../lib/vod/credential-store";
import { nestVodFetch, safeCreateResponse } from "../../../../../../lib/vod/nest-client";
import {
  looksLikeOpaqueId,
  shouldRenewCredential,
} from "../../../../../../lib/vod/session-ops";
import type { VodCredentialEntry } from "../../../../../../lib/vod/credential-crypto";
import {
  decideRenewReconcile,
  fetchRenewStatus,
  nestBodyCode,
  persistStrippedPending,
  stripPending,
} from "../../../../../../lib/vod/renew-reconcile";

type Ctx = { params: Promise<{ sessionId: string }> };

type PrepareBody = {
  sessionId: string;
  rotationId: string;
  sessionToken: string;
  expiresAt: string;
  courseId: string;
  lessonId: string;
  videoAssetId: string;
  accessMode: string;
};

type CommitBody = {
  sessionId: string;
  expiresAt: string;
  alreadyCommitted?: boolean;
};

/**
 * POST /api/vod/playback-sessions/:sessionId/renew
 *
 * Two-phase continuity with Nest/Redis reconciliation (M-H1-1):
 * status → commit | promote | clear-stale+prepare | prepare
 * → Redis durable pending → Nest commit (entitlement re-checked) → Redis promote
 */
export async function POST(request: Request, ctx: Ctx) {
  const blocked = await requireSameOrigin(request);
  if (blocked) return blocked;

  const auth = await requireAppSession();
  if (!auth.ok) return auth.response;

  const { sessionId } = await ctx.params;
  if (!looksLikeOpaqueId(sessionId)) {
    return vodError(400, "invalid_request");
  }

  let force = false;
  try {
    const body = (await request.json().catch(() => ({}))) as {
      force?: unknown;
    };
    force = body.force === true;
  } catch {
    force = false;
  }

  let entry: VodCredentialEntry | null;
  try {
    entry = await getCredential(auth.user.id, sessionId);
  } catch {
    return vodError(503, "storage_unavailable");
  }
  if (!entry) {
    return vodError(404, "session_missing");
  }

  // Reconcile Redis pending against Nest before any commit attempt.
  if (
    entry.rotationState === "ROTATION_PENDING" &&
    entry.rotationId &&
    entry.pendingSessionToken
  ) {
    const statusRes = await fetchRenewStatus(auth.token, sessionId);
    if (!statusRes.ok) {
      return mapNestError(statusRes.status, statusRes.body as { message?: string });
    }
    const decision = decideRenewReconcile(entry, statusRes.status);

    if (decision.action === "commit") {
      return finishCommit(auth.token, decision.entry);
    }

    if (decision.action === "promote_committed") {
      const promoted = await tryPromoteAfterPossibleCommit(
        auth.token,
        decision.entry,
      );
      if (promoted) return promoted;
      // Not actually committed — strip stale pending and continue to prepare.
      try {
        entry = await persistStrippedPending(decision.entry);
      } catch {
        return vodError(503, "storage_unavailable");
      }
    }

    if (decision.action === "clear_stale_and_prepare") {
      try {
        entry = await persistStrippedPending(decision.entry);
      } catch {
        return vodError(503, "storage_unavailable");
      }
    }
  }

  if (!force && !shouldRenewCredential(entry)) {
    return NextResponse.json(
      {
        sessionId: entry.sessionId,
        expiresAt: entry.expiresAt,
        courseId: entry.courseId,
        lessonId: entry.lessonId,
        videoAssetId: entry.videoAssetId,
        accessMode: entry.accessMode,
        playable: true,
        encryption: "HLS-AES-128",
        renewed: false,
        reason: "not_needed",
      },
      { status: 200, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  return runPrepareAndCommit(auth.token, auth.user.id, entry, request);
}

async function runPrepareAndCommit(
  appToken: string,
  userId: string,
  entry: VodCredentialEntry,
  request: Request,
): Promise<Response> {
  void userId;
  const prepareRes = await nestVodFetch(
    appToken,
    `/vod/playback-sessions/${encodeURIComponent(entry.sessionId)}/renew/prepare`,
    {
      method: "POST",
      body: { sessionToken: entry.sessionToken },
      userAgent: request.headers.get("user-agent"),
    },
  );

  if (!prepareRes.ok) {
    return mapNestError(
      prepareRes.status,
      prepareRes.body as { message?: string },
    );
  }

  const prepared = prepareRes.body as unknown as PrepareBody;
  if (
    typeof prepared.sessionToken !== "string" ||
    typeof prepared.rotationId !== "string"
  ) {
    // Nest may have written pending — abort if rotationId present is unknown; fail closed with old Redis.
    return vodError(503, "renewal_failed");
  }

  const pendingEntry: VodCredentialEntry = {
    ...stripPending(entry),
    rotationState: "ROTATION_PENDING",
    rotationId: prepared.rotationId,
    pendingSessionToken: prepared.sessionToken,
    pendingExpiresAt: prepared.expiresAt,
    accessMode: prepared.accessMode || entry.accessMode,
  };

  try {
    await putCredential(pendingEntry);
  } catch {
    await nestVodFetch(
      appToken,
      `/vod/playback-sessions/${encodeURIComponent(entry.sessionId)}/renew/abort`,
      {
        method: "POST",
        body: { rotationId: prepared.rotationId },
      },
    ).catch(() => undefined);
    return vodError(503, "storage_unavailable");
  }

  return finishCommit(appToken, pendingEntry);
}

async function tryPromoteAfterPossibleCommit(
  appToken: string,
  entry: VodCredentialEntry,
): Promise<Response | null> {
  if (!entry.pendingSessionToken || !entry.rotationId) return null;

  // Idempotent commit (may already be committed) then validate pending.
  await nestVodFetch(
    appToken,
    `/vod/playback-sessions/${encodeURIComponent(entry.sessionId)}/renew/commit`,
    {
      method: "POST",
      body: {
        rotationId: entry.rotationId,
        sessionToken: entry.pendingSessionToken,
      },
    },
  ).catch(() => undefined);

  const validate = await nestVodFetch(
    appToken,
    `/vod/playback-sessions/${encodeURIComponent(entry.sessionId)}/validate`,
    {
      method: "POST",
      body: { sessionToken: entry.pendingSessionToken },
    },
  );
  if (!validate.ok) return null;

  const promoted: VodCredentialEntry = {
    ...entry,
    sessionToken: entry.pendingSessionToken,
    expiresAt: entry.pendingExpiresAt || entry.expiresAt,
    issuedAt: new Date().toISOString(),
    rotationState: "ROTATION_COMMITTED",
    rotationId: undefined,
    pendingSessionToken: undefined,
    pendingExpiresAt: undefined,
  };
  try {
    await putCredential(promoted);
  } catch {
    // Nest accepts new token; Redis promote failed — still return success metadata.
  }
  return successResponse(promoted, false);
}

async function finishCommit(
  appToken: string,
  entry: VodCredentialEntry,
): Promise<Response> {
  if (!entry.rotationId || !entry.pendingSessionToken) {
    return vodError(503, "renewal_failed");
  }

  const commitRes = await nestVodFetch(
    appToken,
    `/vod/playback-sessions/${encodeURIComponent(entry.sessionId)}/renew/commit`,
    {
      method: "POST",
      body: {
        rotationId: entry.rotationId,
        sessionToken: entry.pendingSessionToken,
      },
    },
  );

  if (!commitRes.ok) {
    const code = nestBodyCode(commitRes.body);
    // Superseded / expired pending → strip Redis pending, keep old, terminal for this attempt
    // (caller may retry renew which will prepare fresh).
    if (
      code === "ROTATION_SUPERSEDED" ||
      code === "ROTATION_PENDING_EXPIRED" ||
      commitRes.status === 401
    ) {
      try {
        await persistStrippedPending(entry);
      } catch {
        return vodError(503, "storage_unavailable");
      }
      return vodError(
        409,
        "renewal_failed",
        "Rotation superseded or expired; retry renew.",
      );
    }
    // Entitlement denied at commit — pending aborted on Nest; strip Redis pending.
    if (commitRes.status === 403) {
      try {
        await persistStrippedPending(entry);
      } catch {
        /* keep trying to preserve old */
      }
      return mapNestError(403, commitRes.body as { message?: string });
    }
    return mapNestError(
      commitRes.status,
      commitRes.body as { message?: string },
    );
  }

  const committed = commitRes.body as unknown as CommitBody;
  const promoted: VodCredentialEntry = {
    ...entry,
    sessionToken: entry.pendingSessionToken,
    expiresAt: committed.expiresAt || entry.pendingExpiresAt || entry.expiresAt,
    issuedAt: new Date().toISOString(),
    rotationState: "ROTATION_COMMITTED",
    rotationId: undefined,
    pendingSessionToken: undefined,
    pendingExpiresAt: undefined,
  };

  try {
    await putCredential(promoted);
  } catch {
    // Nest committed — Redis still has pending plaintext for recovery. Do not revoke.
    return vodError(503, "storage_unavailable");
  }

  return successResponse(promoted, committed.alreadyCommitted === true);
}

function successResponse(
  promoted: VodCredentialEntry,
  alreadyCommitted: boolean,
): NextResponse {
  const response = {
    ...safeCreateResponse({
      sessionId: promoted.sessionId,
      sessionToken: promoted.sessionToken,
      expiresAt: promoted.expiresAt,
      courseId: promoted.courseId,
      lessonId: promoted.lessonId,
      videoAssetId: promoted.videoAssetId,
      accessMode: promoted.accessMode,
      playable: true,
      encryption: "HLS-AES-128",
      renewed: true,
    }),
    renewed: true as const,
    previousSessionId: promoted.sessionId,
    rotationState: "ROTATION_COMMITTED" as const,
    alreadyCommitted,
  };
  const out = NextResponse.json(response, {
    status: 200,
    headers: { "Cache-Control": "private, no-store" },
  });
  clearLegacyVodCredentialCookie(out.cookies);
  return out;
}
