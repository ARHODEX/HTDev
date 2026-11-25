"use client";

import { useEffect, useState } from "react";
import { Notice } from "@/components/dxc/zharfa-ui-shim";
import { DisinabBadge, DisinabMark, DisinabPlate } from "@/components/dxc/disinab-shim";
import { useAdminAccess } from "@/components/dxc/admin-access";
import { authFetch } from "@/lib/api-client";
import Link from "next/link";

type Overview = {
  summary: Record<string, number | string | null>;
  problems: Array<{ kind: string; count: number; message: string }>;
  google: { gsc: string; ads: string; ga4: string; note: string };
  nextActions: string[];
};

export function AiStudioSeoIntelligencePanel() {
  const { can } = useAdminAccess();
  const allowed = can("ai_studio.read");
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!allowed) return;
    void authFetch<Overview>("/api/admin/ai-studio/seo-intelligence")
      .then(setData)
      .catch((e: unknown) =>
        setError(e instanceof Error ? e.message : "بارگذاری ناموفق"),
      );
  }, [allowed]);

  if (!allowed) {
    return <Notice tone="warning" title="توجه">مجوز ai_studio.read لازم است.</Notice>;
  }

  return (
    <div className="stack-lg">
      <DisinabPlate className="disinab--admin-hero">
        <DisinabMark>SEO</DisinabMark>
        <DisinabBadge>Wave 18</DisinabBadge>
        <p className="disinab__kicker">SEO Intelligence</p>
        <h1 className="disinab__title">هوشمندی سئو و استراتژی محتوا</h1>
        <p className="disinab__lede">
          وضعیت اکوسیستم محتوا، مسائل اولویت‌دار، فرصت‌ها و اقدامات نیازمند تأیید انسانی.
        </p>
      </DisinabPlate>

      {error ? <Notice tone="error" title="خطا">{error}</Notice> : null}

      {data ? (
        <>
          <div className="admin-kpi-grid">
            <div><div className="dxc-kpi__label">کلمات</div><div className="dxc-kpi__value">{data.summary.keywords}</div></div>
            <div><div className="dxc-kpi__label">خوشه‌ها</div><div className="dxc-kpi__value">{data.summary.clusters}</div></div>
            <div><div className="dxc-kpi__label">تداخل باز</div><div className="dxc-kpi__value">{data.summary.openCannibalization}</div></div>
            <div><div className="dxc-kpi__label">شکاف باز</div><div className="dxc-kpi__value">{data.summary.openGaps}</div></div>
            <div><div className="dxc-kpi__label">لینک داخلی</div><div className="dxc-kpi__value">{data.summary.openLinkRecs}</div></div>
            <div><div className="dxc-kpi__label">امتیاز فنی</div><div className="dxc-kpi__value">{data.summary.latestTechScore ?? "—"}</div></div>
            <div><div className="dxc-kpi__label">پیشنهاد هفتگی</div><div className="dxc-kpi__value">{data.summary.pendingStrategyApprovals}</div></div>
          </div>

          <DisinabPlate>
            <h2 className="disinab__title" style={{ fontSize: "1.25rem" }}>مسائل مهم</h2>
            {data.problems.length === 0 ? (
              <p className="disinab__lede">مسئله باز ثبت‌شده‌ای نیست — اسکن‌ها را اجرا کنید.</p>
            ) : (
              <ul className="stack-sm">
                {data.problems.map((p) => (
                  <li key={p.kind}>{p.message} ({p.count})</li>
                ))}
              </ul>
            )}
          </DisinabPlate>

          <DisinabPlate>
            <h2 className="disinab__title" style={{ fontSize: "1.25rem" }}>وضعیت Google</h2>
            <p className="disinab__lede">GSC: {data.google.gsc} · Ads: {data.google.ads} · GA4: {data.google.ga4}</p>
            <p className="dxc-table__muted">{data.google.note}</p>
          </DisinabPlate>

          <div className="admin-actions-row" style={{ flexWrap: "wrap", gap: 8 }}>
            {(
              [
                ["/admin/ai-studio/keywords", "کلمات کلیدی"],
                ["/admin/ai-studio/clusters", "خوشه‌ها"],
                ["/admin/ai-studio/cannibalization", "تداخل"],
                ["/admin/ai-studio/content-gaps", "شکاف محتوا"],
                ["/admin/ai-studio/topic-map", "نقشه موضوع"],
                ["/admin/ai-studio/internal-links", "لینک داخلی"],
                ["/admin/ai-studio/technical-audit", "ممیزی فنی"],
                ["/admin/ai-studio/strategy", "استراتژی هفتگی"],
              ] as const
            ).map(([href, label]) => (
              <Link key={href} className="button button--ghost" href={href}>
                {label}
              </Link>
            ))}
          </div>
        </>
      ) : !error ? (
        <p className="dxc-table__muted">در حال بارگذاری…</p>
      ) : null}
    </div>
  );
}
