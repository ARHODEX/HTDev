import { apiBaseUrl } from "../auth-constants";

export type NestMediaResult =
  | {
      ok: true;
      status: number;
      body: Buffer;
      contentType: string;
      cacheControl: string;
    }
  | {
      ok: false;
      status: number;
      /** Opaque upstream failure — never includes Nest body text with secrets. */
      message: string;
    };

const NO_STORE =
  "private, no-store, no-cache, must-revalidate, max-age=0";

/**
 * Binary/media forward to Nest delivery. Path must already be allowlisted
 * (`/vod/delivery/...` only). Forwards X-Vod-Session-Token server-side only.
 */
export async function nestVodMediaFetch(input: {
  appSessionToken: string;
  nestPath: string;
  sessionToken: string;
}): Promise<NestMediaResult> {
  if (!input.nestPath.startsWith("/vod/delivery/")) {
    throw new Error("VOD BFF media: path not allowlisted");
  }
  if (
    input.nestPath.includes("://") ||
    input.nestPath.includes("..") ||
    input.nestPath.includes("?")
  ) {
    throw new Error("VOD BFF media: rejected upstream URL");
  }

  const url = `${apiBaseUrl()}${input.nestPath}`;
  let res: Response;
  try {
    res = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${input.appSessionToken}`,
        "x-session-token": input.appSessionToken,
        "X-Vod-Session-Token": input.sessionToken,
      },
      cache: "no-store",
    });
  } catch {
    return { ok: false, status: 503, message: "nest_unavailable" };
  }

  if (!res.ok) {
    // Discard body — may contain Nest error text; never leak to client as Nest JSON.
    await res.arrayBuffer().catch(() => undefined);
    return {
      ok: false,
      status: res.status >= 400 && res.status < 600 ? res.status : 502,
      message: "upstream_denied",
    };
  }

  const ab = await res.arrayBuffer();
  const contentType =
    res.headers.get("content-type")?.split(";")[0]?.trim() ||
    "application/octet-stream";
  const cacheControl = res.headers.get("cache-control")?.trim() || NO_STORE;

  return {
    ok: true,
    status: res.status,
    body: Buffer.from(ab),
    contentType,
    cacheControl,
  };
}
