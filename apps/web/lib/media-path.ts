import path from "node:path";

const MEDIA_FILENAME_RE =
  /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}\.(?:jpg|png|webp|gif|mp4|webm|ogg)$/;

/**
 * Resolve only `/media/{covers|lessons}/{uuid}.ext` onto a private upload root.
 * Never resolves arbitrary public/ paths or remote URLs (ZIP / download safety).
 */
export function resolveLocalMediaAssetPath(
  asset: string,
  uploadRoot: string,
): string | null {
  const trimmed = asset.trim();
  if (!trimmed.startsWith("/media/")) return null;
  if (
    trimmed.includes("..") ||
    trimmed.includes("\\") ||
    trimmed.includes("\0")
  ) {
    return null;
  }
  const segments = trimmed.replace(/^\/media\//, "").split("/").filter(Boolean);
  if (segments.length !== 2) return null;
  const [category, filename] = segments;
  if (category !== "covers" && category !== "lessons") return null;
  if (!filename || !MEDIA_FILENAME_RE.test(filename)) return null;

  const root = path.resolve(uploadRoot);
  const full = path.resolve(root, category, filename);
  if (full !== root && !full.startsWith(`${root}${path.sep}`)) return null;
  return full;
}
