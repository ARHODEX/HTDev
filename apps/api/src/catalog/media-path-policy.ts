/**
 * Same rules as apps/web/lib/media-path.ts — keep in sync.
 * FREE ZIP / future private media may only resolve `/media/{covers|lessons}/{uuid}.ext`.
 */

const MEDIA_FILENAME_RE =
  /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}\.(?:jpg|png|webp|gif|mp4|webm|ogg)$/;

export function isAllowedLocalMediaAssetUrl(asset: string): boolean {
  const trimmed = asset.trim();
  if (!trimmed.startsWith("/media/")) return false;
  if (
    trimmed.includes("..") ||
    trimmed.includes("\\") ||
    trimmed.includes("\0")
  ) {
    return false;
  }
  const segments = trimmed.replace(/^\/media\//, "").split("/").filter(Boolean);
  if (segments.length !== 2) return false;
  const [category, filename] = segments;
  if (category !== "covers" && category !== "lessons") return false;
  return Boolean(filename && MEDIA_FILENAME_RE.test(filename));
}
