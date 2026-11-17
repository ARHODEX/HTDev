import { NextResponse } from "next/server";
import { requireAppSession } from "./bff-auth";
import { vodError } from "./bff-errors";
import { rewriteNestPlaylistToBff } from "./bff-playlist-rewrite";
import { getCredential } from "./credential-store";
import {
  assertSafeKeyId,
  assertSafeMediaRelativePath,
  assertSafeSessionId,
  deliveryChannelFromAccessMode,
  MediaPathError,
  nestUpstreamPath,
} from "./media-path";
import { nestVodMediaFetch } from "./nest-media-client";

const SECURITY_HEADERS = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate, max-age=0",
  Pragma: "no-cache",
  Expires: "0",
  "X-Content-Type-Options": "nosniff",
  // Credentialed media must not be shared across users/caches.
  Vary: "Cookie, Authorization",
} as const;

/**
 * Authenticated same-origin media proxy.
 * Loads Redis credential → Nest delivery with X-Vod-Session-Token.
 * Never returns session tokens to the browser.
 */
export async function handleBffMediaRequest(input: {
  sessionId: string;
  kind: "media" | "key";
  relativePath?: string;
  keyId?: string;
}): Promise<Response> {
  const auth = await requireAppSession();
  if (!auth.ok) return auth.response;

  let sessionId: string;
  try {
    sessionId = assertSafeSessionId(input.sessionId);
    if (input.kind === "key") {
      assertSafeKeyId(input.keyId ?? "");
    } else {
      assertSafeMediaRelativePath(input.relativePath ?? "");
    }
  } catch (err) {
    if (err instanceof MediaPathError) {
      return vodError(400, "invalid_request");
    }
    throw err;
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
  if (entry.userId !== auth.user.id || entry.sessionId !== sessionId) {
    return vodError(403, "forbidden");
  }

  const channel = deliveryChannelFromAccessMode(entry.accessMode);
  let nestPath: string;
  try {
    nestPath = nestUpstreamPath({
      sessionId,
      channel,
      kind: input.kind,
      relativePath: input.relativePath,
      keyId: input.keyId,
    });
  } catch (err) {
    if (err instanceof MediaPathError) {
      return vodError(400, "invalid_request");
    }
    throw err;
  }

  const upstream = await nestVodMediaFetch({
    appSessionToken: auth.token,
    nestPath,
    sessionToken: entry.sessionToken,
  });

  if (!upstream.ok) {
    if (upstream.status === 401) return vodError(401, "unauthenticated");
    if (upstream.status === 403) return vodError(403, "forbidden");
    if (upstream.status === 404) {
      return NextResponse.json(
        { error: "not_found", message: "رسانه یافت نشد." },
        { status: 404, headers: SECURITY_HEADERS },
      );
    }
    if (upstream.status === 503) return vodError(503, "nest_unavailable");
    return NextResponse.json(
      { error: "upstream_error", message: "تحویل رسانه ناموفق بود." },
      {
        status: upstream.status >= 400 ? upstream.status : 502,
        headers: SECURITY_HEADERS,
      },
    );
  }

  let body: Buffer = upstream.body;
  let contentType = upstream.contentType;

  const isPlaylist =
    input.kind === "media" &&
    (input.relativePath?.endsWith(".m3u8") ?? false);

  if (isPlaylist) {
    try {
      const text = body.toString("utf8");
      const rewritten = rewriteNestPlaylistToBff(text, { sessionId, channel });
      body = Buffer.from(rewritten, "utf8");
      contentType = "application/vnd.apple.mpegurl";
    } catch (err) {
      if (err instanceof MediaPathError) {
        return vodError(502, "nest_unavailable", "بازنویسی پلی‌لیست نامعتبر بود.");
      }
      throw err;
    }
  }

  if (input.kind === "key") {
    contentType = "application/octet-stream";
  }

  return new NextResponse(new Uint8Array(body), {
    status: 200,
    headers: {
      ...SECURITY_HEADERS,
      "Cache-Control": upstream.cacheControl || SECURITY_HEADERS["Cache-Control"],
      "Content-Type": contentType,
    },
  });
}
