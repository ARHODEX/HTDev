"use client";

import {
  useEffect,
  useRef,
  useState,
  type MutableRefObject,
  type RefObject,
} from "react";
import {
  attachHlsPlayer,
  type AttachedPlayer,
  type DxPlayerUiState,
} from "../lib/vod/attach-hls-player";
import type { DxPlayerDiag, DxQualityLevel } from "../lib/vod/hls-quality";
import { masterPlaylistUrl } from "../lib/vod/player-support";
import { PROGRESS_SAVE_INTERVAL_MS } from "../lib/vod/progress-client";
import { useDxVodSession } from "../lib/vod/use-dx-vod-session";
import { usePlaybackProgress } from "../lib/vod/use-playback-progress";
import { PROGRESS_PERSIST_STATUS_LABEL } from "../lib/vod/progress-write-generation";

const STATE_LABEL: Record<DxPlayerUiState, string> = {
  loading: "در حال بارگذاری…",
  ready: "آماده پخش",
  playing: "در حال پخش",
  paused: "متوقف",
  buffering: "در حال دریافت ادامه ویدیو…",
  ended: "پایان",
  error: "خطا",
};

const FAILURE_LABEL: Record<DxPlayerDiag["lastFailure"], string | null> = {
  none: null,
  manifest: "خطای فهرست پخش",
  playlist: "خطای پلی‌لیست",
  segment: "خطای سگمنت",
  key: "خطای کلید",
  media: "خطای رسانه",
  auth: "خطای دسترسی",
  network: "خطای شبکه",
  other: "خطای پخش",
};

export type DxVodPlayerProps =
  | {
      mode?: "dx_vod";
      courseId: string;
      lessonId: string;
      videoAssetId: string;
      /** Unused in DX_VOD mode. */
      src?: never;
      title: string;
      onClose?: () => void;
    }
  | {
      mode: "progressive";
      courseId: string;
      lessonId: string;
      /** Backend-authorized same-origin `/media/...` path — never client-invented. */
      src: string;
      videoAssetId?: never;
      title: string;
      onClose?: () => void;
    };

/**
 * Canonical custom player for DX_VOD (secure HLS) and SITE_PROGRESSIVE (authorized MP4).
 * Shared UI + progress lifecycle. Progressive is not AES-HLS — label honesty preserved.
 */
export function DxVodPlayer(props: DxVodPlayerProps) {
  const [attempt, setAttempt] = useState(0);
  const retry = () => setAttempt(value => value + 1);
  const isProgressive = props.mode === "progressive";
  if (isProgressive) {
    return (
      <ProgressiveAdapter
        key={attempt}
        onRetry={retry}
        courseId={props.courseId}
        lessonId={props.lessonId}
        src={props.src}
        title={props.title}
        onClose={props.onClose}
      />
    );
  }
  return (
    <DxHlsAdapter
      key={attempt}
      onRetry={retry}
      courseId={props.courseId}
      lessonId={props.lessonId}
      videoAssetId={props.videoAssetId}
      title={props.title}
      onClose={props.onClose}
    />
  );
}

function DxHlsAdapter({
  onRetry,
  courseId,
  lessonId,
  videoAssetId,
  title,
  onClose,
}: {
  onRetry: () => void;
  courseId: string;
  lessonId: string;
  videoAssetId: string;
  title: string;
  onClose?: () => void;
}) {
  const sessionState = useDxVodSession({
    courseId,
    lessonId,
    videoAssetId,
    enabled: true,
  });

  const sessionId =
    sessionState.status === "ready" ? sessionState.session.sessionId : null;
  const accessMode =
    sessionState.status === "ready" ? sessionState.session.accessMode : "student";

  const {
    progress,
    revisionKnown,
    persistStatus,
    persist,
    observePosition,
    snapshotIdentity,
  } = usePlaybackProgress({
    courseId,
    lessonId,
    sessionId,
    enabled: sessionState.status === "ready",
  });

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const attachedRef = useRef<AttachedPlayer | null>(null);
  const [uiState, setUiState] = useState<DxPlayerUiState>("loading");
  const [playerError, setPlayerError] = useState<string | null>(null);
  const [levels, setLevels] = useState<DxQualityLevel[]>([]);
  const [diag, setDiag] = useState<DxPlayerDiag | null>(null);
  const initKeyRef = useRef<string | null>(null);
  const resumeAppliedRef = useRef(false);
  const persistRef = useRef(persist);
  const observeRef = useRef(observePosition);
  const revisionKnownRef = useRef(revisionKnown);
  persistRef.current = persist;
  observeRef.current = observePosition;
  revisionKnownRef.current = revisionKnown;

  useEffect(() => {
    if (sessionState.status !== "ready") return;
    const video = videoRef.current;
    if (!video) return;

    const session = sessionState.session;
    if (initKeyRef.current === session.sessionId && attachedRef.current) {
      return;
    }

    attachedRef.current?.destroy();
    attachedRef.current = null;
    initKeyRef.current = session.sessionId;
    resumeAppliedRef.current = false;
    setPlayerError(null);
    setLevels([]);
    setDiag(null);

    const masterUrl = masterPlaylistUrl(session.sessionId, session.accessMode);
    attachedRef.current = attachHlsPlayer({
      video,
      masterUrl,
      onState: setUiState,
      onError: setPlayerError,
      onDiag: (d) => {
        setDiag(d);
        setLevels(attachedRef.current?.getLevels() ?? []);
      },
    });

    return () => {
      attachedRef.current?.destroy();
      attachedRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionState.status, sessionId, accessMode]);

  useEffect(() => {
    return () => {
      initKeyRef.current = null;
    };
  }, []);

  useResumeOnProgress({
    ready: sessionState.status === "ready",
    videoRef,
    progress,
    resumeAppliedRef,
  });

  useProgressLifecycle({
    ready: sessionState.status === "ready" && Boolean(sessionId),
    videoRef,
    courseId,
    lessonId,
    persistRef,
    observeRef,
    revisionKnownRef,
    snapshotIdentity,
  });

  if (sessionState.status === "loading" || sessionState.status === "idle") {
    return (
      <div className="dx-vod-player" role="status" aria-live="polite">
        <div className="dx-vod-player__stage dx-vod-player__stage--pending">
          <p className="dx-vod-player__status">در حال آماده‌سازی نشست پخش…</p>
        </div>
      </div>
    );
  }

  if (sessionState.status === "unplayable") {
    return (
      <PlayerErrorShell message={sessionState.reason} onClose={onClose} onRetry={onRetry} />
    );
  }

  if (sessionState.status === "error") {
    return (
      <PlayerErrorShell message={sessionState.message} onClose={onClose} onRetry={onRetry} />
    );
  }

  return (
    <PlayerShell
      title={title}
      uiState={uiState}
      playerError={playerError}
      progress={progress}
      persistStatus={persistStatus}
      diag={diag}
      levels={levels}
      videoRef={videoRef}
      deliveryLabel="پخش محافظت‌شده"
      onRetry={onRetry}
      onQualityChange={(value) => {
        const player = attachedRef.current;
        if (!player?.qualityControlsAvailable) return;
        if (value === "auto") {
          player.setAuto();
          setDiag(player.getDiag());
          return;
        }
        const index = Number(value);
        if (!Number.isInteger(index)) return;
        player.setManualLevel(index);
        setDiag(player.getDiag());
      }}
    />
  );
}

function ProgressiveAdapter({
  onRetry,
  courseId,
  lessonId,
  src,
  title,
  onClose,
}: {
  onRetry: () => void;
  courseId: string;
  lessonId: string;
  src: string;
  title: string;
  onClose?: () => void;
}) {
  // Reject non-policy client paths — backend must have authorized `/media/...`.
  const safeSrc =
    src.startsWith("/media/covers/") || src.startsWith("/media/lessons/")
      ? src
      : null;

  const {
    progress,
    revisionKnown,
    persistStatus,
    persist,
    observePosition,
    snapshotIdentity,
  } = usePlaybackProgress({
    courseId,
    lessonId,
    sessionId: null,
    enabled: Boolean(safeSrc),
  });

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [uiState, setUiState] = useState<DxPlayerUiState>("loading");
  const [playerError, setPlayerError] = useState<string | null>(null);
  const resumeAppliedRef = useRef(false);
  const persistRef = useRef(persist);
  const observeRef = useRef(observePosition);
  const revisionKnownRef = useRef(revisionKnown);
  persistRef.current = persist;
  observeRef.current = observePosition;
  revisionKnownRef.current = revisionKnown;

  useEffect(() => {
    if (!safeSrc) {
      setPlayerError("منبع پخش نامعتبر است.");
      setUiState("error");
      return;
    }
    const video = videoRef.current;
    if (!video) return;
    resumeAppliedRef.current = false;
    setPlayerError(null);
    setUiState("loading");
    video.src = safeSrc;

    const onPlaying = () => setUiState("playing");
    const onPause = () => setUiState(video.ended ? "ended" : "paused");
    const onWaiting = () => setUiState("buffering");
    const onCanPlay = () =>
      setUiState(video.paused ? "ready" : "playing");
    const onEnded = () => setUiState("ended");
    const onError = () => {
      setPlayerError(video.error?.code === 2 ? "دریافت ویدیو قطع شد. اتصال اینترنت را بررسی و دوباره تلاش کنید." : "فایل ویدیو در دسترس نیست یا قالب آن پشتیبانی نمی‌شود.");
      setUiState("error");
    };

    video.addEventListener("playing", onPlaying);
    video.addEventListener("pause", onPause);
    video.addEventListener("waiting", onWaiting);
    video.addEventListener("canplay", onCanPlay);
    video.addEventListener("ended", onEnded);
    video.addEventListener("error", onError);
    void video.play().catch(() => {
      /* autoplay may be blocked — user can press play */
      if (!video.error) setUiState("ready");
    });

    return () => {
      video.removeEventListener("playing", onPlaying);
      video.removeEventListener("pause", onPause);
      video.removeEventListener("waiting", onWaiting);
      video.removeEventListener("canplay", onCanPlay);
      video.removeEventListener("ended", onEnded);
      video.removeEventListener("error", onError);
      try {
        video.pause();
      } catch {
        /* ignore */
      }
      video.removeAttribute("src");
      video.load();
    };
  }, [safeSrc, courseId, lessonId]);

  useResumeOnProgress({
    ready: Boolean(safeSrc),
    videoRef,
    progress,
    resumeAppliedRef,
  });

  useProgressLifecycle({
    ready: Boolean(safeSrc),
    videoRef,
    courseId,
    lessonId,
    persistRef,
    observeRef,
    revisionKnownRef,
    snapshotIdentity,
  });

  if (!safeSrc) {
    return (
      <PlayerErrorShell
        message="منبع پخش نامعتبر است."
        onClose={onClose}
      />
    );
  }

  return (
    <PlayerShell
      title={title}
      uiState={uiState}
      playerError={playerError}
      progress={progress}
      persistStatus={persistStatus}
      diag={null}
      levels={[]}
      videoRef={videoRef}
      deliveryLabel="پخش ویدیو"
      onRetry={onRetry}
      onQualityChange={undefined}
    />
  );
}

function useResumeOnProgress(input: {
  ready: boolean;
  videoRef: RefObject<HTMLVideoElement | null>;
  progress: { resumeFromStart: boolean; resumePositionSeconds: number } | null;
  resumeAppliedRef: MutableRefObject<boolean>;
}) {
  useEffect(() => {
    if (!input.ready) return;
    const video = input.videoRef.current;
    if (!video || !input.progress || input.resumeAppliedRef.current) return;

    const applyResume = () => {
      if (input.resumeAppliedRef.current) return;
      input.resumeAppliedRef.current = true;
      const target = input.progress!.resumeFromStart
        ? 0
        : input.progress!.resumePositionSeconds;
      if (target > 0 && Number.isFinite(video.duration) && video.duration > 0) {
        try {
          video.currentTime = Math.min(target, Math.max(0, video.duration - 1));
        } catch {
          /* ignore */
        }
      }
    };

    if (video.readyState >= 1) {
      applyResume();
      return;
    }
    const onMeta = () => applyResume();
    video.addEventListener("loadedmetadata", onMeta);
    return () => video.removeEventListener("loadedmetadata", onMeta);
  }, [input.ready, input.progress, input.videoRef, input.resumeAppliedRef]);
}

function useProgressLifecycle(input: {
  ready: boolean;
  videoRef: RefObject<HTMLVideoElement | null>;
  courseId: string;
  lessonId: string;
  persistRef: MutableRefObject<
    ReturnType<typeof usePlaybackProgress>["persist"]
  >;
  observeRef: MutableRefObject<
    ReturnType<typeof usePlaybackProgress>["observePosition"]
  >;
  revisionKnownRef: MutableRefObject<boolean>;
  snapshotIdentity: ReturnType<typeof usePlaybackProgress>["snapshotIdentity"];
}) {
  useEffect(() => {
    if (!input.ready) return;
    const video = input.videoRef.current;
    if (!video) return;

    const frozenIdentity = input.snapshotIdentity();
    if (!frozenIdentity) return;

    const observeAndMaybePersist = (
      positionSeconds: number,
      opts?: { force?: boolean; keepalive?: boolean; finalize?: boolean },
    ) => {
      input.observeRef.current(positionSeconds);
      if (opts?.finalize) {
        void input.persistRef.current(positionSeconds, {
          force: true,
          keepalive: opts.keepalive,
          identity: frozenIdentity,
          finalize: true,
        });
        return;
      }
      if (!input.revisionKnownRef.current) return;
      void input.persistRef.current(positionSeconds, {
        force: opts?.force,
        keepalive: opts?.keepalive,
        identity: frozenIdentity,
      });
    };

    const onPause = () => {
      observeAndMaybePersist(video.currentTime || 0, { force: true });
    };
    const onEnded = () => {
      observeAndMaybePersist(video.currentTime || 0, { force: true });
    };
    video.addEventListener("pause", onPause);
    video.addEventListener("ended", onEnded);

    const timer = setInterval(() => {
      if (video.paused || video.ended) return;
      observeAndMaybePersist(video.currentTime || 0);
    }, PROGRESS_SAVE_INTERVAL_MS);

    return () => {
      video.removeEventListener("pause", onPause);
      video.removeEventListener("ended", onEnded);
      clearInterval(timer);
      observeAndMaybePersist(video.currentTime || 0, {
        force: true,
        keepalive: true,
        finalize: true,
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input.ready, input.courseId, input.lessonId]);
}

function PlayerErrorShell({
  message,
  onClose,
  onRetry,
}: {
  message: string;
  onClose?: () => void;
  onRetry?: () => void;
}) {
  return (
    <div className="dx-vod-player dx-vod-player--error" role="alert">
      <p>{message}</p>
      {onRetry ? <button type="button" onClick={onRetry}>تلاش مجدد برای پخش</button> : null}
      {onClose ? (
        <button type="button" className="dx-vod-player__close" onClick={onClose}>
          بستن
        </button>
      ) : null}
    </div>
  );
}

function PlayerShell({
  onRetry,
  title,
  uiState,
  playerError,
  progress,
  persistStatus,
  diag,
  levels,
  videoRef,
  deliveryLabel,
  onQualityChange,
}: {
  onRetry?: () => void;
  title: string;
  uiState: DxPlayerUiState;
  playerError: string | null;
  progress: {
    completed: boolean;
    resumeFromStart: boolean;
    resumePositionSeconds: number;
  } | null;
  persistStatus: keyof typeof PROGRESS_PERSIST_STATUS_LABEL;
  diag: DxPlayerDiag | null;
  levels: DxQualityLevel[];
  videoRef: RefObject<HTMLVideoElement | null>;
  deliveryLabel: string;
  onQualityChange?: (value: string) => void;
}) {
  const completed = progress?.completed === true;
  const showQuality =
    Boolean(onQualityChange) &&
    diag?.qualityControlsAvailable === true &&
    levels.length > 0;
  const effectiveLabel =
    diag?.effectiveHeight != null
      ? levels.find((l) => l.height === diag.effectiveHeight)?.label ??
        `${diag.effectiveHeight}p`
      : levels.find((l) => l.index === diag?.effectiveLevel)?.label ?? null;
  const failureHint = diag ? FAILURE_LABEL[diag.lastFailure] : null;
  const persistLabel = PROGRESS_PERSIST_STATUS_LABEL[persistStatus];
  const persistIsAlert =
    persistStatus === "error" || persistStatus === "unavailable";

  const statusBits = [
    playerError ? playerError : STATE_LABEL[uiState],
    completed ? "تکمیل‌شده" : null,
    !progress?.resumeFromStart && progress?.resumePositionSeconds
      ? `ادامه از ${formatClock(progress.resumePositionSeconds)}`
      : null,
    diag?.mode === "auto" && effectiveLabel
      ? `خودکار (${effectiveLabel})`
      : null,
    diag?.mode === "manual" && effectiveLabel
      ? `دستی (${effectiveLabel})`
      : null,
    failureHint && uiState === "buffering" ? failureHint : null,
  ].filter((bit): bit is string => Boolean(bit));

  return (
    <div className="dx-vod-player">
      <div className="dx-vod-player__stage">
        <video
          ref={videoRef}
          className="dx-vod-player__video"
          controls
          controlsList="nodownload noplaybackrate"
          disablePictureInPicture
          disableRemotePlayback
          playsInline
          preload="metadata"
          aria-label={title}
          onContextMenu={(e) => e.preventDefault()}
        />
      </div>
      <div className="dx-vod-player__chrome" aria-live="polite">
        <ul className="dx-vod-player__facts">
          {statusBits.map((bit) => (
            <li key={bit}>{bit}</li>
          ))}
          <li className="dx-vod-player__enc">{deliveryLabel}</li>
        </ul>
        {persistLabel ? (
          <p
            className={
              persistIsAlert
                ? "dx-vod-player__persist dx-vod-player__persist--alert"
                : "dx-vod-player__persist"
            }
            role={persistIsAlert ? "alert" : "status"}
            aria-live={persistIsAlert ? "assertive" : "polite"}
          >
            {persistLabel}
          </p>
        ) : null}
      </div>
      {showQuality && onQualityChange ? (
        <div className="dx-vod-player__quality">
          <label htmlFor="dx-vod-quality">کیفیت پخش</label>
          <select
            id="dx-vod-quality"
            className="dx-vod-player__quality-select"
            value={
              diag?.mode === "manual" ? String(diag.selectedLevel) : "auto"
            }
            onChange={(e) => onQualityChange(e.target.value)}
            aria-describedby="dx-vod-quality-hint"
          >
            <option value="auto">
              خودکار
              {effectiveLabel ? ` — فعلاً ${effectiveLabel}` : ""}
            </option>
            {levels.map((level) => (
              <option key={level.index} value={String(level.index)}>
                {level.label}
              </option>
            ))}
          </select>
          <span id="dx-vod-quality-hint" className="dx-vod-player__quality-hint">
            {diag?.mode === "auto"
              ? "انتخاب خودکار بر اساس سرعت شبکه"
              : "کیفیت دستی تا بازگشت به خودکار"}
          </span>
        </div>
      ) : diag?.support === "native" ? (
        <p className="dx-vod-player__quality-hint" role="note">
          کیفیت پخش در این مرورگر به‌صورت خودکار تنظیم می‌شود.
        </p>
      ) : null}
      {playerError ? (
        <div className="dx-vod-player__err" role="alert">
          {playerError}
          {onRetry ? <button type="button" onClick={onRetry}>تلاش مجدد برای پخش</button> : null}
        </div>
      ) : null}
    </div>
  );
}

function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m.toLocaleString("fa-IR")}:${r.toString().padStart(2, "0")}`;
}
