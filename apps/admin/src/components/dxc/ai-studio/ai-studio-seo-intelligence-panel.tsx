"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import { useEffect, useState } from "react";
import { Notice } from "@/components/dxc/zharfa-ui-shim";
import { DisinabBadge, DisinabPlate } from "@/components/dxc/disinab-shim";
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
  const locale = useLocale();

  const { can } = useAdminAccess();
  const allowed = can("ai_studio.read");
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!allowed) return;
    void authFetch<Overview>("/api/admin/ai-studio/seo-intelligence")
      .then(setData)
      .catch((e: unknown) =>
        setError(e instanceof Error ? e.message : copy(locale, "mdc110938deec")),
      );
  }, [allowed]);

  if (!allowed) {
    return <Notice tone="warning" title={copy(locale, "m0d28b280e4d6")}>{copy(locale, "m41d4f3e8fb9e")}</Notice>;
  }

  return (
    <div className="space-y-4">
      <DisinabPlate className="disinab--admin-hero">
<DisinabBadge>Wave 18</DisinabBadge>
        <p className="disinab__kicker">SEO Intelligence</p>
        <h1 className="disinab__title">{copy(locale, "m4588213ace1d")}</h1>
        <p className="disinab__lede">
          {copy(locale, "m4e6f6f13dec2")}</p>
      </DisinabPlate>

      {error ? <Notice tone="error" title={copy(locale, "mb6f51cadc402")}>{error}</Notice> : null}

      {data ? (
        <>
          <div className="admin-kpi-grid">
            <div><div className="dxc-kpi__label">{copy(locale, "m4707392d78a0")}</div><div className="dxc-kpi__value">{data.summary.keywords}</div></div>
            <div><div className="dxc-kpi__label">{copy(locale, "meafacc9a4c23")}</div><div className="dxc-kpi__value">{data.summary.clusters}</div></div>
            <div><div className="dxc-kpi__label">{copy(locale, "m4fcf24aeff56")}</div><div className="dxc-kpi__value">{data.summary.openCannibalization}</div></div>
            <div><div className="dxc-kpi__label">{copy(locale, "m41bf54139035")}</div><div className="dxc-kpi__value">{data.summary.openGaps}</div></div>
            <div><div className="dxc-kpi__label">{copy(locale, "mc83b07e993ef")}</div><div className="dxc-kpi__value">{data.summary.openLinkRecs}</div></div>
            <div><div className="dxc-kpi__label">{copy(locale, "me93bd85f07c7")}</div><div className="dxc-kpi__value">{data.summary.latestTechScore ?? "—"}</div></div>
            <div><div className="dxc-kpi__label">{copy(locale, "m3a4188747a85")}</div><div className="dxc-kpi__value">{data.summary.pendingStrategyApprovals}</div></div>
          </div>

          <DisinabPlate>
            <h2 className="disinab__title" style={{ fontSize: "1.25rem" }}>{copy(locale, "m2fd1794e0d34")}</h2>
            {data.problems.length === 0 ? (
              <p className="disinab__lede">{copy(locale, "mc67d54675c34")}</p>
            ) : (
              <ul className="stack-sm">
                {data.problems.map((p) => (
                  <li key={p.kind}>{p.message} ({p.count})</li>
                ))}
              </ul>
            )}
          </DisinabPlate>

          <DisinabPlate>
            <h2 className="disinab__title" style={{ fontSize: "1.25rem" }}>{copy(locale, "m44c1f918469e")}</h2>
            <p className="disinab__lede">GSC: {data.google.gsc} · Ads: {data.google.ads} · GA4: {data.google.ga4}</p>
            <p className="dxc-table__muted">{data.google.note}</p>
          </DisinabPlate>

          <div className="flex flex-wrap items-end gap-3" style={{ flexWrap: "wrap", gap: 8 }}>
            {(
              [
                ["/ai-studio/keywords", copy(locale, "m88c6a2a285c8")],
                ["/ai-studio/clusters", copy(locale, "meafacc9a4c23")],
                ["/ai-studio/cannibalization", copy(locale, "m8576943d4cff")],
                ["/ai-studio/content-gaps", copy(locale, "mf09851714567")],
                ["/ai-studio/topic-map", copy(locale, "m169f448f90d5")],
                ["/ai-studio/internal-links", copy(locale, "mc83b07e993ef")],
                ["/ai-studio/technical-audit", copy(locale, "m4c787fe0e04a")],
                ["/ai-studio/strategy", copy(locale, "mdbc7a1e11c45")],
              ] as const
            ).map(([href, label]) => (
              <Link key={href} className="button button--ghost" href={href}>
                {label}
              </Link>
            ))}
          </div>
        </>
      ) : !error ? (
        <p className="dxc-table__muted">{copy(locale, "m51617f693972")}</p>
      ) : null}
    </div>
  );
}
