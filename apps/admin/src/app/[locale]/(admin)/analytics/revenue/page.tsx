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

function formatTomanExact(n: number): string {
  return `${Math.round(n).toLocaleString("fa-IR")} تومان`;
}

function formatDeltaPct(pct: number | null | undefined): string | undefined {
  if (pct == null || Number.isNaN(pct)) return "بدون مبنای قبلی";
  const sign = pct > 0 ? "+" : "";
  const pctFa = pct.toLocaleString("fa-IR", {
    maximumFractionDigits: 1,
    minimumFractionDigits: 1,
  });
  return `نسبت به بازه قبل: ${sign}${pctFa}٪`;
}

function monthLabelFa(month: string): string {
  try {
    return new Date(`${month}-01T00:00:00.000Z`).toLocaleDateString("fa-IR", {
      year: "numeric",
      month: "short",
      timeZone: "UTC",
    });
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

function insightKindLabel(kind: RevenueInsightKind): string {
  switch (kind) {
    case "growth":
      return "رشد";
    case "concentration":
      return "تمرکز";
    case "alert":
      return "هشدار";
    case "forecast":
      return "پیش‌بینی";
    default:
      return "ترکیب";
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

function InsightCard({
  insight,
  featured = false,
}: {
  insight: RevenueInsight;
  featured?: boolean;
}) {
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
            {insightKindLabel(kind)}
          </span>
          {featured ? (
            <span className="dxc-insight-eyebrow text-[11px] text-gray-500 dark:text-white/55">
              برجسته
            </span>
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
            روش: {insight.methodHint}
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
        eyebrow="تحلیل مالی"
        title="تحلیل درآمد"
        description="ارزش سفارش، مقایسه بازه قبلی، ترکیب درگاه/دوره/وضعیت، و پیش‌بینی ماه بعد از روی تجمیع واقعی سفارش‌ها — نه عدد تصادفی."
      />

      <DxcFilterBar
        hint="بازه بر اساس Order.paidAt به‌وقت UTC است."
        clearHref="/analytics/revenue"
      >
        <DxcFilterField label="از تاریخ">
          <Input type="date" name="from" defaultValue={from} />
        </DxcFilterField>
        <DxcFilterField label="تا تاریخ">
          <Input type="date" name="to" defaultValue={to} />
        </DxcFilterField>
      </DxcFilterBar>

      <p className="mb-5 text-sm text-gray-500 dark:text-gray-400">
        {formatDateFa(from)} — {formatDateFa(to)}
        {data?.comparison ? (
          <span className="ms-2 text-gray-400 dark:text-gray-500">
            · مقایسه با{" "}
            {formatDateFa(data.comparison.previousRange.from)} —{" "}
            {formatDateFa(data.comparison.previousRange.to)}
          </span>
        ) : null}
      </p>

      {!data ? (
        <DxcErrorState title="خطا" description="دریافت درآمد ممکن نشد." />
      ) : (
        <>
          <DxcMetricGrid>
            <DxcMetricCard
              label="ارزش خالص سفارش"
              value={formatTomanExact(data.summary.netOrderValueToman)}
              hint={formatDeltaPct(delta?.netOrderValuePct)}
            />
            <DxcMetricCard
              label="سفارش پرداخت‌شده"
              value={data.summary.paidOrders.toLocaleString("fa-IR")}
              hint={formatDeltaPct(delta?.paidOrdersPct)}
            />
            <DxcMetricCard
              label="میانگین سفارش"
              value={formatTomanExact(data.summary.averageOrderValueToman)}
              hint={formatDeltaPct(delta?.averageOrderValuePct)}
            />
            <DxcMetricCard
              label={`پیش‌بینی ${forecast ? monthLabelFa(forecast.targetMonth) : "ماه بعد"}`}
              value={
                forecast
                  ? formatTomanExact(forecast.netOrderValueToman)
                  : "—"
              }
              hint={
                forecast
                  ? `اطمینان ${
                      forecast.confidence === "high"
                        ? "بالا"
                        : forecast.confidence === "medium"
                          ? "متوسط"
                          : "پایین"
                    }`
                  : undefined
              }
            />
          </DxcMetricGrid>

          {insights.length > 0 ? (
            <DxcPanel
              title="بینش‌های هوشمند"
              description="یک سیگنال برجسته از آمار قطعی بازه؛ بقیه در فهرست فشرده."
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
              title="ترکیب درگاه"
              description="سهم ارزش سفارش بر اساس paymentProvider"
              items={(breakdowns?.byGateway ?? []).map((s) => ({
                label: s.label,
                value: s.valueToman,
              }))}
            />
            <DxcDonutChart
              title="ترکیب وضعیت"
              description="PAID در برابر بازپرداخت ادمین"
              items={(breakdowns?.byStatus ?? []).map((s) => ({
                label: s.label,
                value: s.valueToman,
              }))}
            />
            <DxcDonutChart
              title="ترکیب دوره"
              description="تا ۸ دوره برتر در بازه"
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
              title="ارزش پرداخت‌شده روزانه"
              description="سری روزانه status=PAID در بازه انتخابی"
              series={data.daily.map((d) => ({
                date: d.date,
                value: d.paidOrderValueToman,
              }))}
              valueSuffix=" تومان"
            />

            <DxcPanel
              title="دوره‌ها"
              className={cn(DXC_ANALYTICS_SCROLL_PANEL, "h-full min-h-0")}
            >
              {data.courses.length === 0 ? (
                <DxcEmptyState title="بدون فروش دوره" />
              ) : (
                <DxcDataTable
                  headers={["دوره", "پرداخت‌شده", "بازپرداخت", "سفارش"]}
                >
                  {data.courses.map((c) => (
                    <DxcRow
                      key={c.courseId}
                      cells={[
                        c.title,
                        formatTomanExact(c.paidOrderValueToman),
                        formatTomanExact(c.markedRefundOrderValueToman),
                        c.paidOrders.toLocaleString("fa-IR"),
                      ]}
                    />
                  ))}
                </DxcDataTable>
              )}
            </DxcPanel>

            <DxcPanel
              title="روش پیش‌بینی"
              description="شفاف و تکرارپذیر از روی سفارش‌های واقعی."
              className={cn(DXC_ANALYTICS_SCROLL_PANEL, "h-full min-h-0")}
            >
              {forecast ? (
                <div className="space-y-3 text-sm text-gray-600 dark:text-gray-300">
                  <p>
                    {forecast.methodHint ??
                      "میانگین وزنی ماه‌های کامل اخیر با برآورد ماه جاری."}
                  </p>
                  <ul className="space-y-2">
                    {forecast.inputs.map((row) => (
                      <li
                        key={`${row.month}-${row.paced ? "paced" : "raw"}`}
                        className="flex items-center justify-between gap-3 rounded-[12px] border border-brand-500/15 bg-white/50 px-3 py-2 dark:border-brand-400/20 dark:bg-white/[0.03]"
                      >
                        <span>
                          {monthLabelFa(row.month)}
                          {row.paced ? " · برآورد جاری" : ""}
                          {row.weight > 0 ? (
                            <span className="ms-2 text-theme-xs text-gray-500 dark:text-gray-400">
                              وزن {row.weight.toLocaleString("fa-IR")}
                            </span>
                          ) : (
                            <span className="ms-2 text-theme-xs text-gray-500 dark:text-gray-400">
                              ترکیب ۳۰٪
                            </span>
                          )}
                        </span>
                        <span className="font-medium text-gray-800 dark:text-white/90">
                          {formatTomanExact(row.netOrderValueToman)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <details className="group rounded-[12px] border border-brand-500/12 bg-white/40 px-3 py-2 dark:border-brand-400/15 dark:bg-white/[0.02]">
                    <summary className="cursor-pointer list-none text-theme-xs text-gray-500 marker:content-none dark:text-gray-400 [&::-webkit-details-marker]:hidden">
                      جزئیات فنی روش
                    </summary>
                    <p
                      className="mt-2 break-words font-mono text-[11px] leading-relaxed text-gray-500 dark:text-gray-400"
                      dir="ltr"
                    >
                      {forecast.method}
                    </p>
                  </details>
                  <p className="text-theme-xs text-gray-500 dark:text-gray-400">
                    این عدد «نقد تسویه‌شده درگاه» نیست؛ ارزش دفتری سفارش
                    (PAID/REFUNDED) است.
                  </p>
                </div>
              ) : (
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  پیش‌بینی در دسترس نیست.
                </p>
              )}
            </DxcPanel>

            <DxcMonthlyCompareChart
              className={cn(DXC_ANALYTICS_SCROLL_PANEL, "h-full min-h-0")}
              title="مقایسه ماهانه و پیش‌بینی"
              description="شش ماه اخیر بر اساس paidAt + ستون پیش‌بینی ماه بعد از WMA و pace ماه جاری."
              months={monthly.map((m) => ({
                month: m.month,
                label: monthLabelFa(m.month),
                netOrderValueToman: m.netOrderValueToman,
                complete: m.complete,
              }))}
              forecast={
                forecast
                  ? {
                      targetMonth: forecast.targetMonth,
                      label: `${monthLabelFa(forecast.targetMonth)} (پیش‌بینی)`,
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
