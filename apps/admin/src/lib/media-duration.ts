import { spawn } from "node:child_process";
import { access } from "node:fs/promises";
import path from "node:path";
import { mediaUploadDirectory } from "./media-storage";

/**
 * Catalog/syllabus minutes from media duration.
 * Short clips still show at least 1 minute so the UI stays consistent.
 */
export function minutesFromDurationSeconds(seconds: number): number {
  if (!Number.isFinite(seconds) || seconds <= 0) return 0;
  return Math.max(1, Math.round(seconds / 60));
}

function ffprobeBin(): string {
  return process.env.FFPROBE_PATH?.trim() || "ffprobe";
}

/**
 * Probe duration of a local SITE_PROGRESSIVE file under the media upload root.
 * Returns null when ffprobe is unavailable or the file is not a readable video.
 */
export async function probeLocalMediaDurationSeconds(
  mediaUrl: string,
): Promise<number | null> {
  const trimmed = mediaUrl.trim();
  if (!trimmed.startsWith("/media/")) return null;
  const rel = trimmed.slice("/media/".length);
  if (!rel || rel.includes("..") || path.isAbsolute(rel)) return null;

  const absolute = path.join(mediaUploadDirectory(), rel);
  try {
    await access(absolute);
  } catch {
    return null;
  }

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
    const errChunks: Buffer[] = [];
    child.stdout.on("data", (c: Buffer) => chunks.push(c));
    child.stderr.on("data", (c: Buffer) => errChunks.push(c));
    child.on("error", reject);
    child.on("close", (code) => {
      if (code !== 0) {
        reject(
          new Error(
            errChunks.length
              ? Buffer.concat(errChunks).toString("utf8").trim()
              : `ffprobe exit ${code}`,
          ),
        );
        return;
      }
      const raw = Buffer.concat(chunks).toString("utf8").trim();
      const value = Number(raw);
      if (!Number.isFinite(value) || value <= 0) {
        reject(new Error("invalid duration"));
        return;
      }
      resolve(value);
    });
  });
}
