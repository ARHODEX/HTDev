import type { VideoPlaybackProvider } from "@zharfa/database";

/**
 * OWNER-facing labels for lesson delivery. SITE_PROGRESSIVE remains served
 * via legacy public /media until gradual cutover — mark as unmigrated.
 */
export function playbackProviderLabel(
  provider: VideoPlaybackProvider | string,
): string {
  switch (provider) {
    case "SPOTPLAYER":
      return "اسپات‌پلیر";
    case "DX_VOD":
      return "DX VOD (رمزنگاری‌شده)";
    case "SITE_PROGRESSIVE":
      return "پیش‌روندهٔ قدیمی (مهاجرت‌نشده)";
    default:
      return String(provider);
  }
}

export function isUnmigratedProgressive(
  provider: VideoPlaybackProvider | string,
): boolean {
  return provider === "SITE_PROGRESSIVE";
}

/**
 * Backfill rule used by Phase 2 migration (documented for tests).
 * Lessons with a non-empty legacy videoAsset → SITE_PROGRESSIVE;
 * otherwise → SPOTPLAYER (SpotPlayer or no site file).
 */
export function inferPlaybackProviderFromLegacyVideoAsset(
  videoAsset: string | null | undefined,
): "SITE_PROGRESSIVE" | "SPOTPLAYER" {
  return videoAsset?.trim() ? "SITE_PROGRESSIVE" : "SPOTPLAYER";
}
