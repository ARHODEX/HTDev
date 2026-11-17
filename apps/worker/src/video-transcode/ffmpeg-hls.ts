import { spawn, type ChildProcess } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { contentKeyUrn, type ContentKeyMaterial } from "./content-key.js";
import type { LadderRung } from "./ladder.js";

function ffmpegBin(): string {
  return process.env.FFMPEG_PATH?.trim() || "ffmpeg";
}

export type HlsBuildResult = {
  masterPlaylistRel: string;
  variants: Array<{
    name: string;
    height: number;
    bandwidthBps: number;
    playlistRel: string;
  }>;
  keyId: string;
  keyUrn: string;
  encrypted: true;
};

/**
 * HLS with AES-128 segment encryption (Phase 5).
 * Not DRM (Widevine/FairPlay/PlayReady). Browser with the key can decrypt.
 *
 * Playlist URI is a non-HTTP URN — deny-by-default; no public key endpoint.
 */
export async function buildAes128Hls(input: {
  sourceAbsPath: string;
  outputDir: string;
  ladder: LadderRung[];
  hasAudio: boolean;
  material: ContentKeyMaterial;
  workDir: string;
  shouldCancel: () => Promise<boolean>;
}): Promise<HlsBuildResult> {
  await mkdir(input.outputDir, { recursive: true });
  const ladder = input.ladder;
  if (ladder.length === 0) throw new Error("EMPTY_LADDER");

  const keyPath = path.join(input.workDir, "enc.key");
  const keyInfoPath = path.join(input.workDir, "enc.keyinfo");
  await writeFile(keyPath, input.material.key, { flag: "wx" });
  const urn = contentKeyUrn(input.material.keyId);
  // ffmpeg keyinfo: URI line, key file path, IV hex
  await writeFile(
    keyInfoPath,
    `${urn}\n${keyPath}\n${input.material.iv.toString("hex")}\n`,
    { flag: "wx" },
  );

  const args: string[] = ["-y", "-i", input.sourceAbsPath];

  const filterParts: string[] = [];
  const splitLabels = ladder.map((_, i) => `[v${i}]`).join("");
  filterParts.push(`[0:v]split=${ladder.length}${splitLabels}`);
  for (let i = 0; i < ladder.length; i++) {
    const r = ladder[i]!;
    filterParts.push(
      `[v${i}]scale=w=${r.width}:h=${r.height}:force_original_aspect_ratio=decrease,scale=trunc(iw/2)*2:trunc(ih/2)*2[vo${i}]`,
    );
  }
  args.push("-filter_complex", filterParts.join(";"));

  for (let i = 0; i < ladder.length; i++) {
    const r = ladder[i]!;
    args.push("-map", `[vo${i}]`);
    if (input.hasAudio) args.push("-map", "0:a:0?");
    args.push(`-c:v:${i}`, "libx264");
    args.push(`-b:v:${i}`, `${r.videoBitrateK}k`);
    args.push(`-maxrate:v:${i}`, `${Math.round(r.videoBitrateK * 1.07)}k`);
    args.push(`-bufsize:v:${i}`, `${r.videoBitrateK * 2}k`);
    args.push(`-profile:v:${i}`, "main");
    if (input.hasAudio) {
      args.push(`-c:a:${i}`, "aac");
      args.push(`-b:a:${i}`, `${r.audioBitrateK}k`);
      args.push(`-ac:a:${i}`, "2");
    }
  }

  const varStreamMap = ladder
    .map((_, i) => (input.hasAudio ? `v:${i},a:${i}` : `v:${i}`))
    .join(" ");

  args.push(
    "-f",
    "hls",
    "-hls_time",
    "4",
    "-hls_playlist_type",
    "vod",
    "-hls_flags",
    "independent_segments",
    "-hls_key_info_file",
    keyInfoPath,
    "-master_pl_name",
    "master.m3u8",
    "-var_stream_map",
    varStreamMap,
    "-hls_segment_filename",
    path.join(input.outputDir, "stream_%v", "seg_%05d.ts"),
    path.join(input.outputDir, "stream_%v", "index.m3u8"),
  );

  await runFfmpeg(args, input.shouldCancel);

  await assertPlaylistsEncrypted(input.outputDir, urn, ladder.length);

  return {
    masterPlaylistRel: "master.m3u8",
    variants: ladder.map((r, i) => ({
      name: r.name,
      height: r.height,
      bandwidthBps:
        (r.videoBitrateK + (input.hasAudio ? r.audioBitrateK : 0)) * 1000,
      playlistRel: `stream_${i}/index.m3u8`,
    })),
    keyId: input.material.keyId,
    keyUrn: urn,
    encrypted: true,
  };
}

async function assertPlaylistsEncrypted(
  outputDir: string,
  expectedUrn: string,
  variantCount: number,
): Promise<void> {
  for (let i = 0; i < variantCount; i++) {
    const playlist = path.join(outputDir, `stream_${i}`, "index.m3u8");
    const text = await readFile(playlist, "utf8");
    if (!text.includes("#EXT-X-KEY:METHOD=AES-128")) {
      throw new Error(`HLS_KEY_META_MISSING:stream_${i}`);
    }
    if (!text.includes(expectedUrn)) {
      throw new Error(`HLS_KEY_URI_MISMATCH:stream_${i}`);
    }
    // Must not point at a static/public HTTP media path
    if (/URI="https?:\/\/|URI="\/media\//i.test(text)) {
      throw new Error(`HLS_KEY_URI_PUBLIC:stream_${i}`);
    }
  }
}

function runFfmpeg(
  args: string[],
  shouldCancel: () => Promise<boolean>,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const child: ChildProcess = spawn(ffmpegBin(), args, {
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stderr = "";
    child.stderr?.on("data", (c: Buffer) => {
      stderr += c.toString("utf8");
      if (stderr.length > 8000) stderr = stderr.slice(-4000);
    });

    const timer = setInterval(() => {
      void shouldCancel().then((cancel) => {
        if (cancel && !child.killed) {
          child.kill("SIGTERM");
          setTimeout(() => {
            if (!child.killed) child.kill("SIGKILL");
          }, 3000).unref();
        }
      });
    }, 1000);

    child.on("error", (err) => {
      clearInterval(timer);
      reject(err);
    });
    child.on("close", (code, signal) => {
      clearInterval(timer);
      if (signal) {
        reject(new Error(`FFMPEG_SIGNAL:${signal}`));
        return;
      }
      if (code !== 0) {
        // Never include key paths/material — trim ffmpeg noise only.
        const safe = stderr.replace(/\/[^\s]*enc\.key[^\s]*/g, "[redacted]");
        reject(new Error(`FFMPEG_FAILED:${code}:${safe.slice(-400)}`));
        return;
      }
      resolve();
    });
  });
}
