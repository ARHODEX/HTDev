/**
 * Map HLS.js levels to display labels from actual manifest metadata only.
 * Never invent 360p/720p/1080p when absent from the playlist.
 */

export type DxQualityLevel = {
  /** HLS.js level index */
  index: number;
  height: number | null;
  width: number | null;
  bitrate: number | null;
  /** Human label from height, e.g. "720p" — or bitrate fallback */
  label: string;
};

export type DxQualityMode = "auto" | "manual";

export type DxPlayerDiag = {
  mode: DxQualityMode;
  /** -1 when Auto */
  selectedLevel: number;
  effectiveLevel: number | null;
  effectiveHeight: number | null;
  support: "native" | "mse" | "unsupported";
  qualityControlsAvailable: boolean;
  lastFailure:
    | "none"
    | "manifest"
    | "playlist"
    | "segment"
    | "key"
    | "media"
    | "auth"
    | "network"
    | "other";
};

type LevelLike = {
  height?: number;
  width?: number;
  bitrate?: number;
};

export function labelForLevel(level: LevelLike): string {
  const h = level.height;
  if (typeof h === "number" && h > 0) {
    // Round common ladder heights (packager may encode 360/720/1080 ± a few px).
    if (h >= 1000 && h <= 1100) return "1080p";
    if (h >= 680 && h <= 760) return "720p";
    if (h >= 320 && h <= 400) return "360p";
    return `${h}p`;
  }
  if (typeof level.bitrate === "number" && level.bitrate > 0) {
    const kbps = Math.round(level.bitrate / 1000);
    return `${kbps.toLocaleString("fa-IR")} kbps`;
  }
  return "کیفیت";
}

export function mapHlsLevels(levels: LevelLike[]): DxQualityLevel[] {
  const mapped = levels.map((level, index) => ({
    index,
    height: typeof level.height === "number" ? level.height : null,
    width: typeof level.width === "number" ? level.width : null,
    bitrate: typeof level.bitrate === "number" ? level.bitrate : null,
    label: labelForLevel(level),
  }));

  // L-84-2: disambiguate duplicate visible labels using grounded metadata only.
  const counts = new Map<string, number>();
  for (const level of mapped) {
    counts.set(level.label, (counts.get(level.label) ?? 0) + 1);
  }
  return mapped.map((level) => {
    if ((counts.get(level.label) ?? 0) <= 1) return level;
    if (level.bitrate != null && level.bitrate > 0) {
      const kbps = Math.round(level.bitrate / 1000);
      return {
        ...level,
        label: `${level.label} · ${kbps.toLocaleString("fa-IR")} kbps`,
      };
    }
    if (level.width != null && level.width > 0) {
      return {
        ...level,
        label: `${level.label} · ${level.width}×${level.height ?? "?"}`,
      };
    }
    return { ...level, label: `${level.label} · #${level.index}` };
  });
}

/**
 * L-84-4: read HTTP status only from grounded hls.js response / networkDetails.
 * Does not infer auth from error message substrings.
 */
export function extractHlsHttpStatus(input: {
  responseCode?: number;
  networkDetails?: { status?: number } | null;
}): number | undefined {
  if (typeof input.responseCode === "number" && input.responseCode > 0) {
    return input.responseCode;
  }
  const status = input.networkDetails?.status;
  if (typeof status === "number" && status > 0) return status;
  return undefined;
}

/** Classify HLS.js error details for diagnostics — no secrets. */
export function classifyHlsFailure(input: {
  type: string;
  details?: string;
  responseCode?: number;
  networkDetails?: { status?: number } | null;
}): DxPlayerDiag["lastFailure"] {
  const code = extractHlsHttpStatus(input);
  if (code === 401 || code === 403) return "auth";

  const details = (input.details ?? "").toLowerCase();
  if (details.includes("key")) return "key";
  if (details.includes("manifest")) return "manifest";
  if (details.includes("level") || details.includes("playlist")) {
    return "playlist";
  }
  if (
    details.includes("frag") ||
    details.includes("segment") ||
    details.includes("buffer")
  ) {
    if (input.type === "mediaError") return "media";
    return "segment";
  }
  if (input.type === "mediaError") return "media";
  if (input.type === "networkError") return "network";
  return "other";
}

/**
 * Conservative ABR / buffer settings for VOD (not live).
 * Prefer continuity over chasing peak resolution.
 */
export const DX_HLS_ABR_CONFIG = {
  enableWorker: true,
  lowLatencyMode: false,
  /** Cap decode cost to visible player size when possible. */
  capLevelToPlayerSize: true,
  startLevel: -1,
  abrEwmaDefaultEstimate: 500_000,
  abrBandWidthFactor: 0.85,
  abrBandWidthUpFactor: 0.7,
  maxStarvationDelay: 4,
  maxLoadingDelay: 4,
  maxBufferLength: 30,
  maxMaxBufferLength: 60,
  maxBufferHole: 0.5,
} as const;
