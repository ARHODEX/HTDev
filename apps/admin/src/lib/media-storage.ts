import { mkdir, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";

export type MediaCategory = "covers" | "lessons";
export type MediaKind = "image" | "video";

const MEDIA_FILENAME_RE =
  /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}\.(?:jpg|png|webp|gif|mp4|webm|ogg)$/;

const IMAGE_EXT = new Set([".jpg", ".png", ".webp", ".gif"]);
const VIDEO_EXT = new Set([".mp4", ".webm", ".ogg"]);

/**
 * Private on-disk root for progressive uploads.
 * Must NOT live under `public/` — Next static serving would bypass auth.
 * Override with MEDIA_UPLOAD_DIR for shared/prod volumes.
 */
export function mediaUploadDirectory(): string {
  const configured = process.env.MEDIA_UPLOAD_DIR?.trim();
  return configured || path.join(process.cwd(), "storage", "media");
}

export async function saveUploadedMedia(
  category: MediaCategory,
  filename: string,
  bytes: Buffer,
): Promise<void> {
  const destination = path.join(mediaUploadDirectory(), category, filename);
  await mkdir(path.dirname(destination), { recursive: true });
  await writeFile(destination, bytes, { flag: "wx" });
}

export type MediaLibraryItem = {
  url: string;
  category: MediaCategory;
  kind: MediaKind;
  filename: string;
  bytes: number;
  updatedAt: string;
};

function kindFromFilename(filename: string): MediaKind | null {
  const ext = path.extname(filename).toLowerCase();
  if (IMAGE_EXT.has(ext)) return "image";
  if (VIDEO_EXT.has(ext)) return "video";
  return null;
}

export async function listUploadedMedia(input?: {
  kind?: MediaKind | "all";
}): Promise<MediaLibraryItem[]> {
  const want = input?.kind ?? "all";
  const categories: MediaCategory[] = ["covers", "lessons"];
  const items: MediaLibraryItem[] = [];

  for (const category of categories) {
    const dir = path.join(mediaUploadDirectory(), category);
    let names: string[] = [];
    try {
      names = await readdir(dir);
    } catch {
      continue;
    }
    for (const filename of names) {
      if (!MEDIA_FILENAME_RE.test(filename)) continue;
      const kind = kindFromFilename(filename);
      if (!kind) continue;
      if (want !== "all" && kind !== want) continue;
      try {
        const info = await stat(path.join(dir, filename));
        if (!info.isFile()) continue;
        items.push({
          url: `/media/${category}/${filename}`,
          category,
          kind,
          filename,
          bytes: info.size,
          updatedAt: info.mtime.toISOString(),
        });
      } catch {
        /* skip unreadable */
      }
    }
  }

  items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return items;
}

export function resolveUploadedMediaPath(segments: string[]): {
  filePath: string;
  contentType: string;
} | null {
  if (segments.length !== 2) return null;

  const category = segments[0];
  const filename = segments[1];
  if (!category || !filename) return null;
  if (category !== "covers" && category !== "lessons") return null;
  if (!MEDIA_FILENAME_RE.test(filename)) {
    return null;
  }

  const contentTypeByExtension: Record<string, string> = {
    ".jpg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".mp4": "video/mp4",
    ".webm": "video/webm",
    ".ogg": "video/ogg",
  };
  const extension = path.extname(filename);
  const contentType = contentTypeByExtension[extension];
  if (!contentType) return null;

  return {
    filePath: path.join(mediaUploadDirectory(), category, filename),
    contentType,
  };
}
