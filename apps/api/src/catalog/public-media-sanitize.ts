/**
 * Public catalog must never expose storage paths, media URLs, or keys.
 * Clients learn only capability flags; playback goes through authorized endpoints.
 */

import { isAllowedLocalMediaAssetUrl } from "./media-path-policy";

export type PublicLessonMediaFlags = {
  hasSiteVideo: boolean;
  hasPreviewMedia: boolean;
  /**
   * Capability only — never exposes asset ids or paths.
   * Server playback endpoint remains the authority for DX_VOD selection.
   */
  hasDxVodPlayback: boolean;
};

function playableLocalAsset(asset: string | null | undefined): boolean {
  const trimmed = asset?.trim();
  return Boolean(trimmed && isAllowedLocalMediaAssetUrl(trimmed));
}

export function publicLessonMediaFlags(input: {
  isPreview: boolean;
  videoAsset: string | null | undefined;
  previewAsset: string | null | undefined;
  spotPlayerProtected: boolean;
  /** Lesson.playbackProvider === DX_VOD && activeVideoAssetId bound */
  dxVodBound?: boolean;
}): PublicLessonMediaFlags {
  /** Only paths playback-authz will accept — never advertise /previews seed stubs. */
  const hasVideoFile = playableLocalAsset(input.videoAsset);
  const hasPreviewFile = playableLocalAsset(input.previewAsset);
  const siteDeliveryAllowed =
    !input.spotPlayerProtected || input.isPreview;
  const dxVodBound = Boolean(input.dxVodBound);
  return {
    hasSiteVideo: siteDeliveryAllowed && hasVideoFile,
    hasPreviewMedia:
      input.isPreview && (hasPreviewFile || hasVideoFile),
    // SpotPlayer-protected non-preview lessons stay SpotPlayer — no DX_VOD UI hint.
    hasDxVodPlayback: siteDeliveryAllowed && dxVodBound,
  };
}

/**
 * Assert a public JSON payload does not leak video paths / keys.
 * Cover images under /media/covers are allowed for catalog cards.
 */
export function assertNoPublicMediaPathLeak(
  payload: unknown,
  path = "$",
): string[] {
  const leaks: string[] = [];
  walk(payload, path, leaks);
  return leaks;
}

function walk(value: unknown, path: string, leaks: string[]) {
  if (value == null) return;
  if (typeof value === "string") {
    const isVideoPath =
      value.includes("/media/lessons/") ||
      /\.(mp4|webm|ogg|m3u8)(\?|$)/i.test(value);
    if (isVideoPath) leaks.push(path);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, i) => walk(item, `${path}[${i}]`, leaks));
    return;
  }
  if (typeof value === "object") {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (
        k === "videoAsset" ||
        k === "previewAsset" ||
        /ObjectKey$/i.test(k) ||
        k === "encryptionKey" ||
        k === "contentKey"
      ) {
        if (v != null && v !== "") leaks.push(`${path}.${k}`);
        continue;
      }
      walk(v, `${path}.${k}`, leaks);
    }
  }
}
