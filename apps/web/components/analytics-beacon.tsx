"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

const ANON_KEY = "dx_aid";
const SESSION_KEY = "dx_sid";

function readId(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeId(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}

function ensureId(key: string) {
  const existing = readId(key);
  if (existing) return existing;
  const next =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `dx_${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`;
  writeId(key, next);
  return next;
}

function deviceCategory() {
  if (typeof navigator === "undefined") return "desktop";
  return /Mobile|Android|iPhone|iPad/i.test(navigator.userAgent)
    ? "mobile"
    : "desktop";
}

function utmFromSearch(search: string) {
  const sp = new URLSearchParams(search);
  return {
    source: sp.get("utm_source") ?? undefined,
    medium: sp.get("utm_medium") ?? undefined,
    campaign: sp.get("utm_campaign") ?? undefined,
  };
}

export function AnalyticsBeacon() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const sessionRef = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin")) return;
    const anonymousId = ensureId(ANON_KEY);
    let sessionId = sessionRef.current ?? readId(SESSION_KEY) ?? undefined;
    const utm = utmFromSearch(searchParams?.toString() ?? "");
    const occurredAt = new Date().toISOString();
    const pagePath = `${pathname}${searchParams?.toString() ? `?${searchParams}` : ""}`;
    const isLanding = !document.referrer || !document.referrer.includes(location.host);

    void fetch("/api/analytics/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        anonymousId,
        sessionId,
        events: [
          {
            eventName: isLanding ? "landing_page_view" : "page_view",
            occurredAt,
            pagePath,
            referrer: document.referrer || undefined,
            deviceCategory: deviceCategory(),
            ...utm,
            dedupeKey: `${anonymousId}:${pagePath}:${occurredAt.slice(0, 16)}`,
          },
        ],
      }),
      keepalive: true,
    })
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json()) as { sessionId?: string };
        if (data.sessionId) {
          sessionRef.current = data.sessionId;
          writeId(SESSION_KEY, data.sessionId);
        }
      })
      .catch(() => undefined);

    const beat = window.setInterval(() => {
      const sid = sessionRef.current ?? readId(SESSION_KEY) ?? undefined;
      void fetch("/api/analytics/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          anonymousId,
          sessionId: sid,
          events: [
            {
              eventName: "heartbeat",
              occurredAt: new Date().toISOString(),
              pagePath,
              deviceCategory: deviceCategory(),
            },
          ],
        }),
        keepalive: true,
      }).catch(() => undefined);
    }, 60_000);

    return () => window.clearInterval(beat);
  }, [pathname, searchParams]);

  return null;
}
