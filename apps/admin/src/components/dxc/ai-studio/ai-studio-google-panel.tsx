"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import { useEffect, useState } from "react";
import { Button, Notice } from "@/components/dxc/zharfa-ui-shim";
import { DisinabBadge, DisinabPlate } from "@/components/dxc/disinab-shim";
import { useAdminAccess } from "@/components/dxc/admin-access";
import { authFetch } from "@/lib/api-client";

type GoogleStatus = {
  searchConsole: {
    code: string;
    message: string;
    credentialsPresent: boolean;
    connected: boolean;
    metrics: null;
    note?: string;
  };
  ads: {
    code: string;
    message: string;
    missing: string[];
    metrics: null;
    volumeStatus: string;
  };
  ga4: { code: string; message: string; missing: string[] };
};

export function AiStudioGooglePanel() {
  const locale = useLocale();

  const { can } = useAdminAccess();
  const allowed = can("ai_studio.research");
  const [status, setStatus] = useState<GoogleStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [syncNote, setSyncNote] = useState<string | null>(null);

  async function refresh() {
    const data = await authFetch<GoogleStatus>(
      "/api/admin/ai-studio/google/status",
    );
    setStatus(data);
  }

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    async function fetchInitial() {
        const data = await authFetch<GoogleStatus>(
          "/api/admin/ai-studio/google/status",
        );
        if (!cancelled) setStatus(data);
    }

    void fetchInitial().catch((err: unknown) => {
      if (!cancelled) {
        setError(err instanceof Error ? err.message : copy(locale, "mdc110938deec"));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [allowed]);

  async function syncGsc() {
    if (!allowed) return;
    setBusy(true);
    setError(null);
    setSyncNote(null);
    try {
      const res = await authFetch<{
        code: string;
        message: string;
        missing?: string[];
        rows?: unknown[];
      }>("/api/admin/ai-studio/google/gsc/sync", {
        method: "POST",
        body: JSON.stringify({}),
      });
      setSyncNote(
        `${res.code}: ${res.message}${
          res.missing?.length
            ? copy(locale, "mMissingPrefix", { v0: res.missing.join(", ") })
            : ""
        }`,
      );
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "m67e45e73968f"));
    } finally {
      setBusy(false);
    }
  }

  if (!allowed) {
    return <Notice tone="warning" title={copy(locale, "m0d28b280e4d6")}>{copy(locale, "m66fd1dc7ca4a")}</Notice>;
  }

  return (
    <div className="space-y-4">
      <DisinabPlate className="disinab--admin-hero">
<DisinabBadge tone="live">Honest status</DisinabBadge>
        <p className="disinab__kicker">Google Research</p>
        <h1 className="disinab__title">{copy(locale, "m108289cc7ed4")}</h1>
        <p className="disinab__lede">
          {copy(locale, "m7c11ceb07b05")}</p>
        <div className="row" style={{ gap: 12, flexWrap: "wrap" }}>
          <Button type="button" onClick={() => void syncGsc()} disabled={busy}>
            {busy ? copy(locale, "mc8610a60a43c") : copy(locale, "m889ec39d390d")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => void refresh()}
            disabled={busy}
          >
            {copy(locale, "m32f809f21419")}</Button>
        </div>
      </DisinabPlate>

      {error ? <Notice tone="error" title={copy(locale, "mb6f51cadc402")}>{error}</Notice> : null}
      {syncNote ? <Notice tone="information" title={copy(locale, "m55518965c603")}>{syncNote}</Notice> : null}

      {status ? (
        <>
          <DisinabPlate aura={false}>
            <h2 className="disinab__section-title">Google Search Console</h2>
            <p>
              <DisinabBadge
                tone={status.searchConsole.connected ? "live" : "muted"}
              >
                {status.searchConsole.code}
              </DisinabBadge>
            </p>
            <p>{status.searchConsole.message}</p>
            {status.searchConsole.note ? (
              <p className="muted">{status.searchConsole.note}</p>
            ) : null}
            <p className="muted">{copy(locale, "m128975a2a08f")}</p>
          </DisinabPlate>

          <DisinabPlate aura={false}>
            <h2 className="disinab__section-title">Google Ads Keyword Planner</h2>
            <p>
              <DisinabBadge tone="muted">{status.ads.code}</DisinabBadge>
            </p>
            <p>{status.ads.message}</p>
            <p className="muted">
              {copy(locale, "studioVolume")}: <span dir="ltr">{status.ads.volumeStatus}</span>
            </p>
            {status.ads.missing.length ? (
              <ul>
                {status.ads.missing.map((m) => (
                  <li key={m} dir="ltr">
                    {m}
                  </li>
                ))}
              </ul>
            ) : null}
          </DisinabPlate>

          <DisinabPlate aura={false}>
            <h2 className="disinab__section-title">GA4</h2>
            <p>
              <DisinabBadge tone="muted">{status.ga4.code}</DisinabBadge>
            </p>
            <p>{status.ga4.message}</p>
          </DisinabPlate>
        </>
      ) : null}
    </div>
  );
}
