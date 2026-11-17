import { NextResponse } from "next/server";
import { requireAppSession, requireSameOrigin } from "../../../../../../lib/vod/bff-auth";
import { mapNestError, vodError } from "../../../../../../lib/vod/bff-errors";
import {
  getCredential,
  putCredential,
} from "../../../../../../lib/vod/credential-store";
import {
  nestVodFetch,
  type NestValidateResponse,
} from "../../../../../../lib/vod/nest-client";
import {
  applyValidateSuccess,
  looksLikeOpaqueId,
} from "../../../../../../lib/vod/session-ops";
import { scrubSessionToken } from "../../../../../../lib/vod/credential-crypto";

type Ctx = { params: Promise<{ sessionId: string }> };

/**
 * POST /api/vod/playback-sessions/:sessionId/validate
 * Loads server-side Redis credential; never accepts client sessionToken.
 *
 * H1 recovery: if Nest already committed but Redis still has ROTATION_PENDING,
 * validate with pending token and promote Redis.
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

  let entry;
  try {
    entry = await getCredential(auth.user.id, sessionId);
  } catch {
    return vodError(503, "storage_unavailable");
  }
  if (!entry) {
    return vodError(404, "session_missing");
  }

  let nest = await nestVodFetch(
    auth.token,
    `/vod/playback-sessions/${encodeURIComponent(sessionId)}/validate`,
    {
      method: "POST",
      body: { sessionToken: entry.sessionToken },
    },
  );

  // After Nest commit + Redis promote failure: pending token is Nest-valid.
  if (
    !nest.ok &&
    entry.rotationState === "ROTATION_PENDING" &&
    entry.pendingSessionToken
  ) {
    // Try idempotent commit first, then validate pending.
    await nestVodFetch(
      auth.token,
      `/vod/playback-sessions/${encodeURIComponent(sessionId)}/renew/commit`,
      {
        method: "POST",
        body: {
          rotationId: entry.rotationId,
          sessionToken: entry.pendingSessionToken,
        },
      },
    ).catch(() => undefined);

    nest = await nestVodFetch(
      auth.token,
      `/vod/playback-sessions/${encodeURIComponent(sessionId)}/validate`,
      {
        method: "POST",
        body: { sessionToken: entry.pendingSessionToken },
      },
    );

    if (nest.ok) {
      try {
        await putCredential({
          ...entry,
          sessionToken: entry.pendingSessionToken,
          expiresAt: entry.pendingExpiresAt || entry.expiresAt,
          issuedAt: new Date().toISOString(),
          rotationState: "ROTATION_COMMITTED",
          rotationId: undefined,
          pendingSessionToken: undefined,
          pendingExpiresAt: undefined,
        });
      } catch {
        // Nest valid; Redis promote failed — still return validate success.
      }
    }
  }

  if (!nest.ok) {
    return mapNestError(nest.status, nest.body as { message?: string });
  }

  const safe = applyValidateSuccess(
    scrubSessionToken(
      nest.body as Record<string, unknown>,
    ) as unknown as NestValidateResponse,
  );
  return NextResponse.json(safe, {
    status: 200,
    headers: { "Cache-Control": "private, no-store" },
  });
}
