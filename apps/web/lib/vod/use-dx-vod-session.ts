"use client";

import { useEffect, useRef, useState } from "react";
import {
  VOD_RENEWAL_MIN_REMAINING_MS,
  VOD_RENEWAL_REMAINING_FRACTION,
} from "./constants";
import {
  decideCreateOutcomeAdoption,
  fireRevokePlaybackSession,
  processPlaybackSessionCreateResponse,
  type PlaybackSessionCreateMeta,
} from "./playback-session-create";

export type DxVodSessionMeta = PlaybackSessionCreateMeta;

export type DxVodSessionState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; session: DxVodSessionMeta }
  | { status: "unplayable"; reason: string }
  | { status: "error"; message: string };

type CreateBody = {
  courseId: string;
  lessonId: string;
  videoAssetId: string;
};

/**
 * Phase 8.1 BFF session lifecycle for the DX_VOD player.
 * - Single create per mount / lesson binding (no duplicate on re-render)
 * - Renew via existing BFF renew route only (no competing mechanism)
 * - Stale async responses ignored via generation counter
 * - Revoke on unmount / lesson switch (not on mere re-render)
 * - M-83-4: always parse successful create body before cancel → targeted revoke
 */
export function useDxVodSession(input: {
  courseId: string | null;
  lessonId: string | null;
  videoAssetId: string | null;
  enabled: boolean;
}): DxVodSessionState {
  const [state, setState] = useState<DxVodSessionState>({ status: "idle" });
  const generationRef = useRef(0);
  const renewInFlightRef = useRef(false);
  const sessionRef = useRef<DxVodSessionMeta | null>(null);
  const renewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (
      !input.enabled ||
      !input.courseId ||
      !input.lessonId ||
      !input.videoAssetId
    ) {
      setState({ status: "idle" });
      return;
    }

    const generation = ++generationRef.current;
    const binding: CreateBody = {
      courseId: input.courseId,
      lessonId: input.lessonId,
      videoAssetId: input.videoAssetId,
    };

    let cancelled = false;

    function isStale() {
      return cancelled || generation !== generationRef.current;
    }

    function clearRenewTimer() {
      if (renewTimerRef.current) {
        clearTimeout(renewTimerRef.current);
        renewTimerRef.current = null;
      }
    }

    function scheduleRenew(session: DxVodSessionMeta) {
      clearRenewTimer();
      const expires = new Date(session.expiresAt).getTime();
      const now = Date.now();
      const remaining = expires - now;
      if (!Number.isFinite(remaining) || remaining <= 0) {
        void doRenew(session.sessionId);
        return;
      }
      const delay = Math.max(
        1_000,
        Math.min(
          remaining - VOD_RENEWAL_MIN_REMAINING_MS,
          remaining * (1 - VOD_RENEWAL_REMAINING_FRACTION),
        ),
      );
      renewTimerRef.current = setTimeout(() => {
        void doRenew(session.sessionId);
      }, delay);
    }

    async function doRenew(sessionId: string) {
      if (isStale()) return;
      if (renewInFlightRef.current) return;
      renewInFlightRef.current = true;
      try {
        const res = await fetch(
          `/api/vod/playback-sessions/${encodeURIComponent(sessionId)}/renew`,
          {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({}),
            cache: "no-store",
          },
        );
        if (isStale()) return;
        if (!res.ok) {
          sessionRef.current = null;
          setState({
            status: "error",
            message: "تمدید نشست پخش ناموفق بود.",
          });
          return;
        }
        const data = (await res.json()) as DxVodSessionMeta & {
          renewed?: boolean;
          reason?: string;
        };
        if (isStale()) return;
        if (data.playable === false) {
          sessionRef.current = null;
          setState({
            status: "unplayable",
            reason: "نشست پس از تمدید قابل پخش نیست.",
          });
          return;
        }
        const next: DxVodSessionMeta = {
          sessionId: data.sessionId,
          expiresAt: data.expiresAt,
          courseId: data.courseId,
          lessonId: data.lessonId,
          videoAssetId: data.videoAssetId,
          accessMode: data.accessMode,
          playable: data.playable,
          encryption: data.encryption,
        };
        sessionRef.current = next;
        setState({ status: "ready", session: next });
        scheduleRenew(next);
      } catch {
        if (isStale()) return;
        sessionRef.current = null;
        setState({
          status: "error",
          message: "تمدید نشست پخش ناموفق بود.",
        });
      } finally {
        renewInFlightRef.current = false;
      }
    }

    async function createAndStart() {
      setState({ status: "loading" });
      try {
        const res = await fetch("/api/vod/playback-sessions", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(binding),
          cache: "no-store",
        });

        const outcome = await processPlaybackSessionCreateResponse({
          res,
          isStale,
          revokeSession: fireRevokePlaybackSession,
        });

        // M-85-A: re-check staleness after helper returns — never adopt/surface stale.
        const decision = decideCreateOutcomeAdoption({
          outcome,
          isStale,
          revokeSession: fireRevokePlaybackSession,
        });
        if (decision.action === "ignore") return;
        if (decision.action === "surface-error") {
          setState({ status: "error", message: decision.message });
          return;
        }
        if (decision.action === "surface-unplayable") {
          setState({ status: "unplayable", reason: decision.reason });
          return;
        }

        sessionRef.current = decision.session;
        setState({ status: "ready", session: decision.session });
        scheduleRenew(decision.session);
      } catch {
        if (isStale()) return;
        setState({
          status: "error",
          message: "ایجاد نشست پخش ناموفق بود.",
        });
      }
    }

    void createAndStart();

    return () => {
      cancelled = true;
      clearRenewTimer();
      // Cleanup runs on unmount or lesson/asset switch — not on mere re-render.
      const sid = sessionRef.current?.sessionId;
      sessionRef.current = null;
      if (sid) {
        fireRevokePlaybackSession(sid);
      }
    };
  }, [input.enabled, input.courseId, input.lessonId, input.videoAssetId]);

  return state;
}
