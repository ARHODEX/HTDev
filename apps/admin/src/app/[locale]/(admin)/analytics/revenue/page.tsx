import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
import {
  DxcDonutChart,
  DxcLineChart,
  DxcMonthlyCompareChart,
} from "@/components/dxc/admin-charts";
import {
  DXC_ANALYTICS_SCROLL_PANEL,
  DxcAnalyticsFolio,
  DxcDataTable,
  DxcEmptyState,
  DxcErrorState,
  DxcFilterBar,
  DxcFilterField,
  DxcMetricCard,
  DxcMetricGrid,
  DxcPageHeader,
  DxcPanel,
  DxcRow,
} from "@/components/dxc/page-kit";
import { Input } from "@/components/ui/input";
import {
  fetchAdminRevenueAnalytics,
  formatDateFa,
  type RevenueInsight,
  type RevenueInsightKind,
} from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";
import { cn } from "@/utils";

type SearchParams = Promise<{ from?: string; to?: string }>;

function defaultRange() {
  const to = new Date();
  const from = new Date(
    Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate() - 29),
  );
  return {
    from: from.toISOString().slice(0, 10),
    to: to.toISOString().slice(0, 10),
  };
}

function formatTomanExact(locale: string, n: number): string {
  return copy(locale, "mb3767e286fba", { v0: Math.round(n).toLocaleString(locale === "en" ? "en-US" : "fa-IR") });
}

function formatDeltaPct(locale: string, pct: number | null | undefined): string | undefined {
  if (pct == null || Number.isNaN(pct)) return copy(locale, "m2ab12b742cf6");
  const sign = pct > 0 ? "+" : "";
  const pctFa = pct.toLocaleString(locale === "en" ? "en-US" : "fa-IR", {
    maximumFractionDigits: 1,
    minimumFractionDigits: 1,
  });
  return copy(locale, "m27a6ba0e830f", { v0: sign, v1: pctFa });
}

function monthLabelFa(locale: string, month: string): string {
  try {
    return new Date(`${month}-01T00:00:00.000Z`).toLocaleDateString(
      locale === "en" ? "en-US" : "fa-IR",
      {
        year: "numeric",
        month: "short",
        timeZone: "UTC",
      },
    );
  } catch {
    return month;
  }
}

function insightKindFromId(id: string): RevenueInsightKind {
  if (id.startsWith("growth")) return "growth";
  if (id.includes("concentration") || id === "gateway-concentration")
    return "concentration";
  if (id === "anomaly-spike" || id === "refund-rate") return "alert";
  if (id === "forecast") return "forecast";
  return "mix";
}

function insightKindLabel(locale: string, kind: RevenueInsightKind): string {
  switch (kind) {
    case "growth":
      return copy(locale, "mb61d6e99cbb0");
    case "concentration":
      return copy(locale, "m6187182080ab");
    case "alert":
      return copy(locale, "me161777334d4");
    case "forecast":
      return copy(locale, "m2aac22a96af0");
    default:
      return copy(locale, "mfddfffe6eb9a");
  }
}

function insightTone(severity: "info" | "positive" | "warning") {
  switch (severity) {
    case "positive":
      return "dxc-insight--positive border-success-500/30 bg-success-500/[0.07] dark:border-success-400/35 dark:bg-success-500/[0.09]";
    case "warning":
      return "dxc-insight--warning border-warning-500/30 bg-warning-500/[0.07] dark:border-warning-400/35 dark:bg-warning-500/[0.09]";
    default:
      return "dxc-insight--info border-brand-500/22 bg-brand-500/[0.04] dark:border-brand-400/28 dark:bg-white/[0.03]";
  }
}

function insightChipTone(severity: "info" | "positive" | "warning") {
  switch (severity) {
    case "positive":
      return "bg-success-500/15 text-success-700 dark:bg-success-400/15 dark:text-success-200";
    case "warning":
      return "bg-warning-500/15 text-warning-800 dark:bg-warning-400/15 dark:text-warning-200";
    default:
      return "bg-brand-500/12 text-brand-700 dark:bg-brand-400/15 dark:text-brand-200";
  }
}

function pickFeaturedInsight(insights: RevenueInsight[]): {
  featured: RevenueInsight;
  rest: RevenueInsight[];
} {
  const rank = (insight: RevenueInsight) => {
    if (insight.severity === "warning") return 0;
    if (insight.kind === "growth" || insight.id.startsWith("growth")) return 1;
    if (insight.severity === "positive") return 2;
    return 3;
  };
  const sorted = [...insights].sort((a, b) => rank(a) - rank(b));
  const featured = sorted[0]!;
  return {
    featured,
    rest: insights.filter((item) => item.id !== featured.id),
  };
}

async function InsightCard({
  insight,
  featured = false,
}: {
  insight: RevenueInsight;
  featured?: boolean;
}) {
  const locale = await getLocale();

  const kind = insight.kind ?? insightKindFromId(insight.id);
  return (
    <li
      className={cn(
        "dxc-insight-chip relative overflow-hidden rounded-[18px] border",
        insightTone(insight.severity),
        featured ? "px-5 py-5 sm:px-6 sm:py-6" : "px-4 py-3.5",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "dxc-insight-accent pointer-events-none absolute inset-y-3 start-0 w-0.5 rounded-full",
          insight.severity === "positive" && "bg-success-500/70",
          insight.severity === "warning" && "bg-warning-500/75",
          insight.severity === "info" && "bg-brand-500/55",
        )}
      />
      <div className="ps-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide",
              insightChipTone(insight.severity),
            )}
          >
            {insightKindLabel(locale, kind)}
          </span>
          {featured ? (
            <span className="dxc-insight-eyebrow text-[11px] text-gray-500 dark:text-white/55">
              {copy(locale, "mc6de46027bd2")}</span>
          ) : null}
        </div>
        <p
          className={cn(
            "dxc-insight-title mt-2 font-semibold tracking-tight text-gray-900 dark:text-white",
            featured ? "text-base sm:text-lg" : "text-sm",
          )}
        >
          {insight.title}
        </p>
        <p
          className={cn(
            "dxc-insight-detail mt-1.5 leading-relaxed text-gray-600 dark:text-white/70",
            featured ? "text-sm sm:text-[15px]" : "text-theme-sm",
          )}
        >
          {insight.detail}
        </p>
        {insight.methodHint ? (
          <p className="mt-2 text-theme-xs leading-relaxed text-gray-500 dark:text-white/45">
            {copy(locale, "m62d4d2cec04e")}{insight.methodHint}
          </p>
        ) : null}
      </div>
    </li>
  );
}

export default async function RevenuePage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const locale = await getLocale();

  await requireAdminPage("/analytics/revenue");
  const sp = await searchParams;
  const fb = defaultRange();
  const from = sp.from || fb.from;
  const to = sp.to || fb.to;
  const data = await fetchAdminRevenueAnalytics({ from, to });

  const delta = data?.comparison?.delta;
  const forecast = data?.forecast;
  const insights = data?.insights ?? [];
  const breakdowns = data?.breakdowns;
  const monthly = data?.monthly ?? [];

  return (
    <DxcAnalyticsFolio>
      <DxcPageHeader
        eyebrow={copy(locale, "m371cccbdf3d3")}
        title={copy(locale, "m24d681ac4bb9")}
        description={copy(locale, "m42c91be47948")}
      />

      <DxcFilterBar
        hint={copy(locale, "mfd00bf4c187d")}
        clearHref="/analytics/revenue"
      >
        <DxcFilterField label={copy(locale, "m46e7250c7aa8")}>
          <Input type="date" name="from" defaultValue={from} />
        </DxcFilterField>
        <DxcFilterField label={copy(locale, "m1669071d7a44")}>
          <Input type="date" name="to" defaultValue={to} />
        </DxcFilterField>
      </DxcFilterBar>

      <p className="mb-5 text-sm text-gray-500 dark:text-gray-400">
        {formatDateFa(locale, from)} — {formatDateFa(locale, to)}
        {data?.comparison ? (
          <span className="ms-2 text-gray-400 dark:text-gray-500">
            {copy(locale, "me94bd0150840")}{" "}
            {formatDateFa(locale, data.comparison.previousRange.from)} —{" "}
            {formatDateFa(locale, data.comparison.previousRange.to)}
          </span>
        ) : null}
      </p>

      {!data ? (
        <DxcErrorState title={copy(locale, "mb6f51cadc402")} description={copy(locale, "m5442c3fdc111")} />
      ) : (
        <>
          <DxcMetricGrid>
            <DxcMetricCard
              label={copy(locale, "me0bf7a8040aa")}
              value={formatTomanExact(locale, data.summary.netOrderValueToman)}
              hint={formatDeltaPct(locale, delta?.netOrderValuePct)}
            />
            <DxcMetricCard
              label={copy(locale, "m7912eff35e02")}
              value={data.summary.paidOrders.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}
              hint={formatDeltaPct(locale, delta?.paidOrdersPct)}
            />
            <DxcMetricCard
              label={copy(locale, "m115555d41075")}
              value={formatTomanExact(locale, data.summary.averageOrderValueToman)}
              hint={formatDeltaPct(locale, delta?.averageOrderValuePct)}
            />
            <DxcMetricCard
              label={copy(locale, "ma0505ffa25eb", { v0: forecast ? monthLabelFa(locale, forecast.targetMonth) : copy(locale, "mMonthNext") })}
              value={
                forecast
                  ? formatTomanExact(locale, forecast.netOrderValueToman)
                  : "—"
              }
              hint={
                forecast
                  ? copy(locale, "me914b1de4576", { v0: forecast.confidence === "high"
                        ? copy(locale, "mConfidenceHigh")
                        : forecast.confidence === "medium"
                          ? copy(locale, "mConfidenceMedium")
                          : copy(locale, "mConfidenceLow") })
                  : undefined
              }
            />
          </DxcMetricGrid>

          {insights.length > 0 ? (
            <DxcPanel
              title={copy(locale, "m519570c814c2")}
              description={copy(locale, "ma09f19951046")}
              className="mb-6"
            >
              {(() => {
                const { featured, rest } = pickFeaturedInsight(insights);
                return (
                  <div className="dxc-insight-stack space-y-3">
                    <ul className="list-none p-0">
                      <InsightCard insight={featured} featured />
                    </ul>
                    {rest.length > 0 ? (
                      <ul className="grid list-none gap-2.5 p-0 sm:grid-cols-2 xl:grid-cols-[repeat(auto-fit,minmax(14rem,1fr))]">
                        {rest.map((insight) => (
                          <InsightCard key={insight.id} insight={insight} />
                        ))}
                      </ul>
                    ) : null}
                  </div>
                );
              })()}
            </DxcPanel>
          ) : null}

          <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
            <DxcDonutChart
              title={copy(locale, "m4ff47be76c32")}
              description={copy(locale, "mbde82cf7d70e")}
              items={(breakdowns?.byGateway ?? []).map((s) => ({
                label: s.label,
                value: s.valueToman,
              }))}
            />
            <DxcDonutChart
              title={copy(locale, "m9fbae493e341")}
              description={copy(locale, "m891322155bbb")}
              items={(breakdowns?.byStatus ?? []).map((s) => ({
                label: s.label,
                value: s.valueToman,
              }))}
            />
            <DxcDonutChart
              title={copy(locale, "mcea3935ff6f7")}
              description={copy(locale, "m666fd6de7389")}
              items={(breakdowns?.byCourse ?? []).map((s) => ({
                label: s.label,
                value: s.valueToman,
              }))}
            />
          </div>

          {/* 2×2 on xl (stacked on mobile): each plate scrolls independently */}
          <div className="mb-6 grid grid-cols-1 gap-4 xl:grid-cols-2 xl:items-stretch">
            <DxcLineChart
              className={cn(DXC_ANALYTICS_SCROLL_PANEL, "h-full min-h-0")}
              title={copy(locale, "mdc1514594b6a")}
              description={copy(locale, "md1e801a9191c")}
              series={data.daily.map((d) => ({
                date: d.date,
                value: d.paidOrderValueToman,
              }))}
              valueSuffix={copy(locale, "m306eba506939")}
            />

            <DxcPanel
              title={copy(locale, "m6091e3e223c3")}
              className={cn(DXC_ANALYTICS_SCROLL_PANEL, "h-full min-h-0")}
            >
              {data.courses.length === 0 ? (
                <DxcEmptyState title={copy(locale, "m462f38ada66d")} />
              ) : (
                <DxcDataTable
                  headers={[copy(locale, "m053abf8d2b90"), copy(locale, "m8a4c21182f0f"), copy(locale, "m4f778889345e"), copy(locale, "mbea6a97262e0")]}
                >
                  {data.courses.map((c) => (
                    <DxcRow
                      key={c.courseId}
                      cells={[
                        c.title,
                        formatTomanExact(locale, c.paidOrderValueToman),
                        formatTomanExact(locale, c.markedRefundOrderValueToman),
                        c.paidOrders.toLocaleString(locale === "en" ? "en-US" : "fa-IR"),
                      ]}
                    />
                  ))}
                </DxcDataTable>
              )}
            </DxcPanel>

            <DxcPanel
              title={copy(locale, "md7caf9803ba8")}
              description={copy(locale, "md9c1701b9e18")}
              className={cn(DXC_ANALYTICS_SCROLL_PANEL, "h-full min-h-0")}
            >
              {forecast ? (
                <div className="space-y-3 text-sm text-gray-600 dark:text-gray-300">
                  <p>
                    {forecast.methodHint ??
                      copy(locale, "mf4d11e719262")}
                  </p>
                  <ul className="space-y-2">
                    {forecast.inputs.map((row) => (
                      <li
                        key={`${row.month}-${row.paced ? "paced" : "raw"}`}
                        className="flex items-center justify-between gap-3 rounded-[12px] border border-brand-500/15 bg-white/50 px-3 py-2 dark:border-brand-400/20 dark:bg-white/[0.03]"
                      >
                        <span>
                          {monthLabelFa(locale, row.month)}
                          {row.paced ? copy(locale, "m320442ecbca0") : ""}
                          {row.weight > 0 ? (
                            <span className="ms-2 text-theme-xs text-gray-500 dark:text-gray-400">
                              {copy(locale, "mfd69aeb42847")}{row.weight.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}
                            </span>
                          ) : (
                            <span className="ms-2 text-theme-xs text-gray-500 dark:text-gray-400">
                              {copy(locale, "mad7d43088d99")}</span>
                          )}
                        </span>
                        <span className="font-medium text-gray-800 dark:text-white/90">
                          {formatTomanExact(locale, row.netOrderValueToman)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <details className="group rounded-[12px] border border-brand-500/12 bg-white/40 px-3 py-2 dark:border-brand-400/15 dark:bg-white/[0.02]">
                    <summary className="cursor-pointer list-none text-theme-xs text-gray-500 marker:content-none dark:text-gray-400 [&::-webkit-details-marker]:hidden">
                      {copy(locale, "mc17d98dc1548")}</summary>
                    <p
                      className="mt-2 break-words font-mono text-[11px] leading-relaxed text-gray-500 dark:text-gray-400"
                      dir="ltr"
                    >
                      {forecast.method}
                    </p>
                  </details>
                  <p className="text-theme-xs text-gray-500 dark:text-gray-400">
                    {copy(locale, "m3cb06f14236c")}</p>
                </div>
              ) : (
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {copy(locale, "m944cf44222d7")}</p>
              )}
            </DxcPanel>

            <DxcMonthlyCompareChart
              className={cn(DXC_ANALYTICS_SCROLL_PANEL, "h-full min-h-0")}
              title={copy(locale, "m7009e9f119dc")}
              description={copy(locale, "m0831e2ef712f")}
              months={monthly.map((m) => ({
                month: m.month,
                label: monthLabelFa(locale, m.month),
                netOrderValueToman: m.netOrderValueToman,
                complete: m.complete,
              }))}
              forecast={
                forecast
                  ? {
                      targetMonth: forecast.targetMonth,
                      label: copy(locale, "mc0f57c492e19", { v0: monthLabelFa(locale, forecast.targetMonth) }),
                      netOrderValueToman: forecast.netOrderValueToman,
                    }
                  : null
              }
            />
          </div>
        </>
      )}
    </DxcAnalyticsFolio>
  );
}
