import { NextResponse } from "next/server";
import { requireAppSession, requireSameOrigin } from "../../../../../../lib/vod/bff-auth";
import { mapNestError, vodError } from "../../../../../../lib/vod/bff-errors";
import {
  clearLegacyVodCredentialCookie,
  deleteCredential,
  getCredential,
} from "../../../../../../lib/vod/credential-store";
import { nestVodFetch } from "../../../../../../lib/vod/nest-client";
import { looksLikeOpaqueId } from "../../../../../../lib/vod/session-ops";

type Ctx = { params: Promise<{ sessionId: string }> };

/**
 * POST /api/vod/playback-sessions/:sessionId/revoke
 * Ownership via Redis credential bound to authenticated userId.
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
    // No local credential — do not probe Nest (cross-user leak prevention).
    const out = NextResponse.json(
      { sessionId, status: "REVOKED", local: true },
      { status: 200, headers: { "Cache-Control": "private, no-store" } },
    );
    clearLegacyVodCredentialCookie(out.cookies);
    return out;
  }

  const nest = await nestVodFetch(
    auth.token,
    `/vod/playback-sessions/${encodeURIComponent(sessionId)}/revoke`,
    {
      method: "POST",
      body: { sessionToken: entry.sessionToken },
    },
  );

  try {
    await deleteCredential(auth.user.id, sessionId);
  } catch {
    // Nest may already be revoked; still surface storage issue if delete fails hard.
    if (!nest.ok && nest.status >= 500) {
      return mapNestError(nest.status, nest.body as { message?: string });
    }
  }

  if (!nest.ok && nest.status !== 403 && nest.status !== 404) {
    const err = mapNestError(nest.status, nest.body as { message?: string });
    clearLegacyVodCredentialCookie(err.cookies);
    return err;
  }

  const out = NextResponse.json(
    { sessionId, status: "REVOKED" },
    { status: 200, headers: { "Cache-Control": "private, no-store" } },
  );
  clearLegacyVodCredentialCookie(out.cookies);
  return out;
}
