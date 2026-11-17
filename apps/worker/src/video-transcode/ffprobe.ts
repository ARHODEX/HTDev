import { spawn } from "node:child_process";

export type ProbeInfo = {
  durationSeconds: number;
  width: number;
  height: number;
  videoCodec: string;
  audioCodec: string | null;
  hasVideo: boolean;
  hasAudio: boolean;
};

const MAX_DURATION_SECONDS = 6 * 60 * 60;
const MAX_EDGE = 4096;

function ffprobeBin(): string {
  return process.env.FFPROBE_PATH?.trim() || "ffprobe";
}

export async function probeVideoFile(absolutePath: string): Promise<ProbeInfo> {
  const raw = await runFfprobeJson(absolutePath);
  const streams = Array.isArray(raw.streams) ? raw.streams : [];
  const format = (raw.format ?? {}) as Record<string, unknown>;
  const video = streams.find(
    (s) => (s as { codec_type?: string }).codec_type === "video",
  ) as
    | {
        codec_name?: string;
        width?: number;
        height?: number;
        duration?: string;
      }
    | undefined;
  const audio = streams.find(
    (s) => (s as { codec_type?: string }).codec_type === "audio",
  ) as { codec_name?: string } | undefined;

  if (!video) {
    throw new Error("PROBE_NO_VIDEO_STREAM");
  }

  const width = Number(video.width) || 0;
  const height = Number(video.height) || 0;
  if (width < 16 || height < 16) {
    throw new Error("PROBE_INVALID_DIMENSIONS");
  }
  if (width > MAX_EDGE || height > MAX_EDGE) {
    throw new Error("PROBE_DIMENSIONS_TOO_LARGE");
  }

  const durationFromFormat = Number(format.duration);
  const durationFromStream = Number(video.duration);
  const durationSeconds = Number.isFinite(durationFromFormat)
    ? durationFromFormat
    : Number.isFinite(durationFromStream)
      ? durationFromStream
      : 0;
  if (!(durationSeconds > 0.2)) {
    throw new Error("PROBE_INVALID_DURATION");
  }
  if (durationSeconds > MAX_DURATION_SECONDS) {
    throw new Error("PROBE_DURATION_TOO_LONG");
  }

  const videoCodec = String(video.codec_name || "").toLowerCase();
  if (!videoCodec) throw new Error("PROBE_UNKNOWN_VIDEO_CODEC");

  return {
    durationSeconds,
    width,
    height,
    videoCodec,
    audioCodec: audio?.codec_name
      ? String(audio.codec_name).toLowerCase()
      : null,
    hasVideo: true,
    hasAudio: Boolean(audio),
  };
}

function runFfprobeJson(absolutePath: string): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const args = [
      "-v",
      "quiet",
      "-print_format",
      "json",
      "-show_format",
      "-show_streams",
      absolutePath,
    ];
    const child = spawn(ffprobeBin(), args, { stdio: ["ignore", "pipe", "pipe"] });
    const chunks: Buffer[] = [];
    const errChunks: Buffer[] = [];
    child.stdout.on("data", (c: Buffer) => chunks.push(c));
    child.stderr.on("data", (c: Buffer) => errChunks.push(c));
    child.on("error", (err) => reject(err));
    child.on("close", (code) => {
      if (code !== 0) {
        reject(
          new Error(
            `FFPROBE_FAILED:${code}:${Buffer.concat(errChunks).toString("utf8").slice(0, 200)}`,
          ),
        );
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")) as Record<
          string,
          unknown
        >);
      } catch {
        reject(new Error("FFPROBE_JSON_PARSE"));
      }
    });
  });
}
