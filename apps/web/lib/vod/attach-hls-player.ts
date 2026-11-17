import Hls, { type ErrorData, type Events } from "hls.js";
import {
  classifyHlsFailure,
  DX_HLS_ABR_CONFIG,
  extractHlsHttpStatus,
  mapHlsLevels,
  type DxPlayerDiag,
  type DxQualityLevel,
  type DxQualityMode,
} from "./hls-quality";
import {
  detectHlsSupport,
  HLS_MAX_MEDIA_RETRIES,
  HLS_MAX_NETWORK_RETRIES,
  type HlsSupportKind,
} from "./player-support";

export type DxPlayerUiState =
  | "loading"
  | "ready"
  | "playing"
  | "paused"
  | "buffering"
  | "ended"
  | "error";

export type AttachHlsPlayerOptions = {
  video: HTMLVideoElement;
  masterUrl: string;
  onState: (state: DxPlayerUiState) => void;
  onError: (message: string) => void;
  onDiag?: (diag: DxPlayerDiag) => void;
  /** Test injection — labeled stub. */
  hlsIsSupported?: () => boolean;
  /** Test injection — labeled stub. */
  createHls?: (config: ConstructorParameters<typeof Hls>[0]) => Hls;
};

export type AttachedPlayer = {
  support: HlsSupportKind;
  /** False for native HLS — manual quality cannot be enforced. */
  qualityControlsAvailable: boolean;
  destroy: () => void;
  getLevels: () => DxQualityLevel[];
  getMode: () => DxQualityMode;
  setAuto: () => void;
  setManualLevel: (index: number) => boolean;
  getDiag: () => DxPlayerDiag;
};

/**
 * Attach native HLS or hls.js to a video element.
 * Never switches to an unprotected URL on failure.
 * ABR is default; manual levels only when MSE/hls.js is active.
 */
export function attachHlsPlayer(
  options: AttachHlsPlayerOptions,
): AttachedPlayer {
  const { video, masterUrl, onState, onError, onDiag } = options;
  let destroyed = false;
  let hls: Hls | null = null;
  let networkRetries = 0;
  let mediaRetries = 0;
  let mode: DxQualityMode = "auto";
  let selectedLevel = -1;
  let levels: DxQualityLevel[] = [];
  let lastFailure: DxPlayerDiag["lastFailure"] = "none";

  const support = detectHlsSupport(
    video,
    options.hlsIsSupported ?? (() => Hls.isSupported()),
  );

  function emitDiag() {
    if (destroyed || !onDiag) return;
    onDiag(getDiag());
  }

  function getDiag(): DxPlayerDiag {
    const effective =
      hls && support === "mse"
        ? hls.currentLevel >= 0
          ? hls.currentLevel
          : hls.loadLevel >= 0
            ? hls.loadLevel
            : null
        : null;
    const effLevel =
      effective != null ? levels.find((l) => l.index === effective) : null;
    return {
      mode,
      selectedLevel,
      effectiveLevel: effective,
      effectiveHeight: effLevel?.height ?? null,
      support,
      qualityControlsAvailable: support === "mse",
      lastFailure,
    };
  }

  function safeState(s: DxPlayerUiState) {
    if (!destroyed) onState(s);
  }
  function safeError(msg: string) {
    if (!destroyed) {
      onError(msg);
      onState("error");
      emitDiag();
    }
  }

  function clearFailureIfRecovered() {
    if (lastFailure === "none") return;
    lastFailure = "none";
    emitDiag();
  }

  const onPlay = () => safeState("playing");
  const onPause = () => {
    if (!video.ended) safeState("paused");
  };
  const onWaiting = () => safeState("buffering");
  const onPlaying = () => {
    // L-84-1: confirmed playback resumption clears sticky failure diag.
    clearFailureIfRecovered();
    safeState("playing");
  };
  const onEnded = () => safeState("ended");
  const onCanPlay = () => safeState("ready");

  video.addEventListener("play", onPlay);
  video.addEventListener("pause", onPause);
  video.addEventListener("waiting", onWaiting);
  video.addEventListener("playing", onPlaying);
  video.addEventListener("ended", onEnded);
  video.addEventListener("canplay", onCanPlay);

  safeState("loading");

  function cleanupListeners() {
    video.removeEventListener("play", onPlay);
    video.removeEventListener("pause", onPause);
    video.removeEventListener("waiting", onWaiting);
    video.removeEventListener("playing", onPlaying);
    video.removeEventListener("ended", onEnded);
    video.removeEventListener("canplay", onCanPlay);
  }

  const api: AttachedPlayer = {
    support,
    qualityControlsAvailable: support === "mse",
    destroy: () => {
      destroyed = true;
      cleanupListeners();
      if (hls) {
        hls.destroy();
        hls = null;
      }
      video.removeAttribute("src");
      try {
        video.load();
      } catch {
        /* ignore */
      }
    },
    getLevels: () => levels.slice(),
    getMode: () => mode,
    setAuto: () => {
      if (!hls || support !== "mse" || destroyed) return;
      mode = "auto";
      selectedLevel = -1;
      hls.currentLevel = -1;
      emitDiag();
    },
    setManualLevel: (index: number) => {
      if (!hls || support !== "mse" || destroyed) return false;
      if (!levels.some((l) => l.index === index)) return false;
      mode = "manual";
      selectedLevel = index;
      hls.currentLevel = index;
      emitDiag();
      return true;
    },
    getDiag,
  };

  if (support === "unsupported") {
    lastFailure = "other";
    safeError("مرورگر شما از پخش HLS پشتیبانی نمی‌کند.");
    return api;
  }

  if (support === "native") {
    video.src = masterUrl;
    video.load();
    emitDiag();
    api.destroy = () => {
      destroyed = true;
      cleanupListeners();
      video.removeAttribute("src");
      video.load();
    };
    return api;
  }

  // MSE + hls.js — ABR default
  const config: ConstructorParameters<typeof Hls>[0] = {
    ...DX_HLS_ABR_CONFIG,
    xhrSetup(xhr) {
      // Same-origin cookies only — never attach session tokens.
      xhr.withCredentials = true;
    },
  };

  hls = options.createHls
    ? options.createHls(config)
    : new Hls(config);

  hls.loadSource(masterUrl);
  hls.attachMedia(video);

  hls.on(Hls.Events.MANIFEST_PARSED, (_evt, data) => {
    levels = mapHlsLevels(data.levels ?? hls?.levels ?? []);
    // Ensure Auto after parse (hls.js default; re-affirm after remount).
    if (mode === "auto" && hls) {
      hls.currentLevel = -1;
      selectedLevel = -1;
    }
    safeState("ready");
    emitDiag();
  });

  hls.on(Hls.Events.LEVEL_SWITCHED, () => {
    // L-84-1: successful level transition clears sticky failure diag.
    if (lastFailure !== "none") lastFailure = "none";
    emitDiag();
  });

  hls.on(Hls.Events.ERROR, (_event: Events.ERROR, data: ErrorData) => {
    if (destroyed) return;

    const networkDetails =
      data.networkDetails &&
      typeof (data.networkDetails as { status?: number }).status === "number"
        ? { status: (data.networkDetails as { status: number }).status }
        : undefined;

    const responseCode = extractHlsHttpStatus({
      responseCode:
        data.response && typeof data.response.code === "number"
          ? data.response.code
          : undefined,
      networkDetails,
    });

    lastFailure = classifyHlsFailure({
      type: data.type,
      details: data.details,
      responseCode,
      networkDetails,
    });

    if (!data.fatal) {
      emitDiag();
      return;
    }

    // Authorization / entitlement failures — do not retry indefinitely.
    if (lastFailure === "auth" || responseCode === 401 || responseCode === 403) {
      safeError("دسترسی پخش نامعتبر یا منقضی است.");
      return;
    }

    if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
      if (networkRetries < HLS_MAX_NETWORK_RETRIES) {
        networkRetries += 1;
        safeState("buffering");
        emitDiag();
        hls?.startLoad();
        return;
      }
      const msg =
        lastFailure === "key"
          ? "دریافت کلید محتوا ناموفق بود."
          : lastFailure === "manifest"
            ? "بارگذاری فهرست پخش ناموفق بود."
            : lastFailure === "segment"
              ? "بارگذاری بخش رسانه ناموفق بود."
              : "بارگذاری رسانه ناموفق بود.";
      safeError(msg);
      return;
    }

    if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
      if (mediaRetries < HLS_MAX_MEDIA_RETRIES) {
        mediaRetries += 1;
        safeState("buffering");
        emitDiag();
        hls?.recoverMediaError();
        return;
      }
      safeError("خطای پخش رسانه.");
      return;
    }

    safeError("پخش HLS با خطا متوقف شد.");
  });

  emitDiag();
  return api;
}
