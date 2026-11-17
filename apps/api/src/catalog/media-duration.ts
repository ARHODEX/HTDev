import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { isAllowedLocalMediaAssetUrl } from "./media-path-policy";

/**
 * Syllabus / catalog minutes from probed media duration.
 * Short clips still show at least 1 minute.
 */
export function minutesFromDurationSeconds(seconds: number): number {
  if (!Number.isFinite(seconds) || seconds <= 0) return 0;
  return Math.max(1, Math.round(seconds / 60));
}

function ffprobeBin(): string {
  return process.env.FFPROBE_PATH?.trim() || "ffprobe";
}

function mediaUploadRoots(): string[] {
  const configured = process.env.MEDIA_UPLOAD_DIR?.trim();
  const roots: string[] = [];
  if (configured) roots.push(configured);
  // Nest often runs from apps/api; Next stores under apps/web/storage/media (private).
  roots.push(path.join(process.cwd(), "storage", "media"));
  roots.push(path.join(process.cwd(), "../web/storage/media"));
  // Legacy public path (pre-hardening) — read-only fallback for existing Dev files.
  roots.push(path.join(process.cwd(), "public", "media"));
  roots.push(path.join(process.cwd(), "../web/public/media"));
  return roots;
}

export function resolveLocalMediaAbsolutePath(
  mediaUrl: string | null | undefined,
): string | null {
  const raw = mediaUrl?.trim() ?? "";
  if (!raw || !isAllowedLocalMediaAssetUrl(raw)) return null;
  const rel = raw.replace(/^\/media\//, "");
  for (const root of mediaUploadRoots()) {
    const absolute = path.join(root, rel);
    if (absolute.includes("..")) continue;
    if (existsSync(absolute)) return absolute;
  }
  return null;
}

/**
 * Probe SITE_PROGRESSIVE duration from disk. Null when unavailable.
 */
export async function probeLocalMediaDurationSeconds(
  mediaUrl: string | null | undefined,
): Promise<number | null> {
  const absolute = resolveLocalMediaAbsolutePath(mediaUrl);
  if (!absolute) return null;
  try {
    const seconds = await runFfprobeDuration(absolute);
    return seconds > 0 ? seconds : null;
  } catch {
    return null;
  }
}

function runFfprobeDuration(absolutePath: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      ffprobeBin(),
      [
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        absolutePath,
      ],
      { stdio: ["ignore", "pipe", "pipe"] },
    );
    const chunks: Buffer[] = [];
    child.stdout.on("data", (c: Buffer) => chunks.push(c));
    child.on("error", reject);
    child.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(`ffprobe exit ${code}`));
        return;
      }
      const value = Number(Buffer.concat(chunks).toString("utf8").trim());
      if (!Number.isFinite(value) || value <= 0) {
        reject(new Error("invalid duration"));
        return;
      }
      resolve(value);
    });
  });
}
