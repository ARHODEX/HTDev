/**
 * HLS environment detection for DX_VOD player.
 * Never falls back to unprotected progressive URLs.
 */

export type HlsSupportKind = "native" | "mse" | "unsupported";

export function detectHlsSupport(
  video?: HTMLVideoElement | null,
  // Injectable for tests — labeled stub surface.
  hlsJsIsSupported?: () => boolean,
): HlsSupportKind {
  const el =
    video ??
    (typeof document !== "undefined"
      ? document.createElement("video")
      : null);
  if (!el || typeof el.canPlayType !== "function") return "unsupported";

  // Safari / iOS native HLS
  const canNative = el.canPlayType("application/vnd.apple.mpegurl") !== "";
  if (canNative) return "native";

  const mseOk =
    typeof hlsJsIsSupported === "function"
      ? hlsJsIsSupported()
      : typeof window !== "undefined" &&
          // Caller normally passes Hls.isSupported — default only in browser.
          false;

  if (mseOk) return "mse";
  return "unsupported";
}

export function masterPlaylistUrl(
  sessionId: string,
  accessMode: string,
): string {
  const review =
    accessMode === "owner_review" || accessMode === "instructor_review";
  const base = review
    ? `/api/vod/delivery/review/sessions/${encodeURIComponent(sessionId)}/media`
    : `/api/vod/delivery/sessions/${encodeURIComponent(sessionId)}/media`;
  return `${base}/master.m3u8`;
}

/** Bounded media recovery — no infinite loops. */
export const HLS_MAX_NETWORK_RETRIES = 3;
export const HLS_MAX_MEDIA_RETRIES = 2;
