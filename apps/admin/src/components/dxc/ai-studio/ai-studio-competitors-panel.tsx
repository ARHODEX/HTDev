"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import { useEffect, useState } from "react";
import { Button, Notice } from "@/components/dxc/zharfa-ui-shim";
import {
  DisinabBadge,
  DisinabPlate,
} from "@/components/dxc/disinab-shim";
import { useAdminAccess } from "@/components/dxc/admin-access";
import { authFetch } from "@/lib/api-client";

type Competitor = {
  id: string;
  domain: string;
  displayName: string;
  enabled: boolean;
  priority: number;
  homepageUrl: string;
  lastScanAt: string | null;
  lastScanStatus: string;
  lastError: string | null;
  pageCount: number;
};

type Comparison = {
  dxcode: { articles: number; courses: number; note: string };
  competitors: Array<{
    id: string;
    domain: string;
    displayName: string;
    pageCount: number;
    articleLike: number;
    courseLike: number;
    recentTitles: Array<string | null>;
    traffic: string;
    rankings: string;
    backlinks: string;
    lastScanStatus: string;
  }>;
  repeatedSubjects: Array<{ title: string; competitorMentions: number }>;
  gapsNote: string;
};

export function AiStudioCompetitorsPanel() {
  const locale = useLocale();

  const { can } = useAdminAccess();
  const allowed = can("ai_studio.research");
  const [rows, setRows] = useState<Competitor[]>([]);
  const [comparison, setComparison] = useState<Comparison | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scanNote, setScanNote] = useState<string | null>(null);

  async function refresh() {
    const [list, cmp] = await Promise.all([
      authFetch<Competitor[]>("/api/admin/ai-studio/competitors"),
      authFetch<Comparison>("/api/admin/ai-studio/competitors/comparison"),
    ]);
    setRows(list);
    setComparison(cmp);
  }

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    async function fetchInitial() {
        const [list, cmp] = await Promise.all([
          authFetch<Competitor[]>("/api/admin/ai-studio/competitors"),
          authFetch<Comparison>("/api/admin/ai-studio/competitors/comparison"),
        ]);
        if (!cancelled) setRows(list);
        if (!cancelled) setComparison(cmp);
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

  async function scanAll() {
    if (!allowed) return;
    setBusy(true);
    setError(null);
    setScanNote(null);
    try {
      const res = await authFetch<{
        jobId: string;
        results: Array<{ domain: string; pagesOk: number; pagesFail: number }>;
      }>("/api/admin/ai-studio/competitors/scan", {
        method: "POST",
        body: JSON.stringify({}),
      });
      setScanNote(
        copy(locale, "m13cd54a643e2", { v0: res.results.length, v1: res.jobId.slice(0, 8) }),
      );
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "m7a3282eb3b8e"));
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
<DisinabBadge>Wave 17</DisinabBadge>
        <p className="disinab__kicker">Competitive Intelligence</p>
        <h1 className="disinab__title">{copy(locale, "m290faa8435a1")}</h1>
        <p className="disinab__lede">
          {copy(locale, "m1fd89caec905")}</p>
        <div className="row" style={{ gap: 12, flexWrap: "wrap" }}>
          <Button type="button" onClick={() => void scanAll()} disabled={busy}>
            {busy ? copy(locale, "m3953e6e962cd") : copy(locale, "mbf2a2279fc87")}
          </Button>
          <Button type="button" variant="ghost" onClick={() => void refresh()} disabled={busy}>
            {copy(locale, "mb98662b701dd")}</Button>
        </div>
      </DisinabPlate>

      {error ? <Notice tone="error" title={copy(locale, "mb6f51cadc402")}>{error}</Notice> : null}
      {scanNote ? <Notice tone="success" title={copy(locale, "m92c111cb9aa3")}>{scanNote}</Notice> : null}

      <DisinabPlate aura={false}>
        <h2 className="disinab__section-title">{copy(locale, "m663dd9d0109c")}</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>{copy(locale, "m45dd06ba40e4")}</th>
                <th>{copy(locale, "mecb3db892bda")}</th>
                <th>{copy(locale, "m390db7381358")}</th>
                <th>{copy(locale, "m0d5070c9cf43")}</th>
                <th>{copy(locale, "m31816817241e")}</th>
                <th>{copy(locale, "m55518965c603")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.displayName}</td>
                  <td dir="ltr">{r.domain}</td>
                  <td>{r.priority}</td>
                  <td>{r.pageCount}</td>
                  <td>{r.lastScanAt ? new Date(r.lastScanAt).toLocaleString(locale === "en" ? "en-US" : "fa-IR") : "—"}</td>
                  <td>
                    <DisinabBadge tone={r.enabled ? "live" : "muted"}>
                      {r.lastScanStatus}
                    </DisinabBadge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DisinabPlate>

      {comparison ? (
        <DisinabPlate aura={false}>
          <h2 className="disinab__section-title">{copy(locale, "m71b23be393ac")}</h2>
          <p className="muted">{comparison.dxcode.note}</p>
          <p className="muted">
            {copy(locale, "maac1fd2ab2a5")}{comparison.dxcode.articles} {copy(locale, "m4c04a9823f7b")}{" "}
            {comparison.dxcode.courses}
          </p>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{copy(locale, "m3f67f4428cbd")}</th>
                  <th>{copy(locale, "mf7bf6417bb01")}</th>
                  <th>{copy(locale, "mc9bd213b6ea1")}</th>
                  <th>{copy(locale, "m7ea4dcca5c5a")}</th>
                  <th>{copy(locale, "m4494ed37f3fb")}</th>
                  <th>{copy(locale, "m82b69438621f")}</th>
                </tr>
              </thead>
              <tbody>
                {comparison.competitors.map((c) => (
                  <tr key={c.id}>
                    <td>{c.displayName}</td>
                    <td>{c.pageCount}</td>
                    <td>
                      {c.articleLike} / {c.courseLike}
                    </td>
                    <td>{c.traffic}</td>
                    <td>{c.rankings}</td>
                    <td>{c.backlinks}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h3 className="disinab__section-title">{copy(locale, "ma3f7b1fdaa8c")}</h3>
          <ul className="stack-sm">
            {comparison.repeatedSubjects.slice(0, 12).map((s) => (
              <li key={s.title}>
                {s.title}{" "}
                <span className="muted">({s.competitorMentions} {copy(locale, "m828cc0773690")}</span>
              </li>
            ))}
            {comparison.repeatedSubjects.length === 0 ? (
              <li className="muted">{copy(locale, "m940d9131de49")}</li>
            ) : null}
          </ul>
          <p className="muted">{comparison.gapsNote}</p>
        </DisinabPlate>
      ) : null}
    </div>
  );
}
