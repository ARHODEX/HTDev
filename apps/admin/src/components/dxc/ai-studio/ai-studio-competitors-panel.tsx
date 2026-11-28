"use client";

import { useEffect, useState } from "react";
import { Button, Notice } from "@/components/dxc/zharfa-ui-shim";
import {
  DisinabBadge,
  DisinabMark,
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
        setError(err instanceof Error ? err.message : "بارگذاری ناموفق");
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
        `اسکن ${res.results.length} رقیب تمام شد (job ${res.jobId.slice(0, 8)}…)`,
      );
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "اسکن ناموفق بود.");
    } finally {
      setBusy(false);
    }
  }

  if (!allowed) {
    return <Notice tone="warning" title="توجه">مجوز ai_studio.research لازم است.</Notice>;
  }

  return (
    <div className="stack-lg">
      <DisinabPlate className="disinab--admin-hero">
        <DisinabMark>رقبا</DisinabMark>
        <DisinabBadge>Wave 17</DisinabBadge>
        <p className="disinab__kicker">Competitive Intelligence</p>
        <h1 className="disinab__title">هوش رقابتی DXCode</h1>
        <p className="disinab__lede">
          رجیستری قابل‌ویرایش پنج رقیب اولیه، اسکن محترمانهٔ صفحات عمومی، و مقایسهٔ
          پوشش موضوعی — بدون کپی محتوا و بدون متریک ساختگی.
        </p>
        <div className="row" style={{ gap: 12, flexWrap: "wrap" }}>
          <Button type="button" onClick={() => void scanAll()} disabled={busy}>
            {busy ? "در حال اسکن…" : "اسکن رقبا"}
          </Button>
          <Button type="button" variant="ghost" onClick={() => void refresh()} disabled={busy}>
            تازه‌سازی
          </Button>
        </div>
      </DisinabPlate>

      {error ? <Notice tone="error" title="خطا">{error}</Notice> : null}
      {scanNote ? <Notice tone="success" title="انجام شد">{scanNote}</Notice> : null}

      <DisinabPlate aura={false}>
        <h2 className="disinab__section-title">رجیستری رقبا</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>نام</th>
                <th>دامنه</th>
                <th>اولویت</th>
                <th>صفحات</th>
                <th>آخرین اسکن</th>
                <th>وضعیت</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.displayName}</td>
                  <td dir="ltr">{r.domain}</td>
                  <td>{r.priority}</td>
                  <td>{r.pageCount}</td>
                  <td>{r.lastScanAt ? new Date(r.lastScanAt).toLocaleString("fa-IR") : "—"}</td>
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
          <h2 className="disinab__section-title">مقایسه DXCode در برابر رقبا</h2>
          <p className="muted">{comparison.dxcode.note}</p>
          <p className="muted">
            DXCode — مقالات: {comparison.dxcode.articles} · دوره‌ها:{" "}
            {comparison.dxcode.courses}
          </p>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>رقیب</th>
                  <th>صفحات مشاهده‌شده</th>
                  <th>مقاله/دوره‌مانند</th>
                  <th>ترافیک</th>
                  <th>رتبه</th>
                  <th>بک‌لینک</th>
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
          <h3 className="disinab__section-title">موضوعات تکراری بین رقبا</h3>
          <ul className="stack-sm">
            {comparison.repeatedSubjects.slice(0, 12).map((s) => (
              <li key={s.title}>
                {s.title}{" "}
                <span className="muted">({s.competitorMentions} رقیب)</span>
              </li>
            ))}
            {comparison.repeatedSubjects.length === 0 ? (
              <li className="muted">پس از اسکن موفق پر می‌شود.</li>
            ) : null}
          </ul>
          <p className="muted">{comparison.gapsNote}</p>
        </DisinabPlate>
      ) : null}
    </div>
  );
}
