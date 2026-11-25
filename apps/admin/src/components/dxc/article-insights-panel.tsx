import {
  DxcDataTable,
  DxcEmptyState,
  DxcMetricCard,
  DxcMetricGrid,
  DxcPanel,
  DxcRow,
} from "@/components/dxc/page-kit";
import { Link } from "@/i18n/navigation";
import type { AdminPathInsights } from "@/lib/admin";

export function ArticleInsightsPanel({
  slug,
  insights,
}: {
  slug: string;
  insights: AdminPathInsights | null;
}) {
  const path = `/journal/${slug}`;
  const trafficHref = `/analytics/traffic?from=${encodeURIComponent(
    insights?.range.from.slice(0, 10) ?? "",
  )}&to=${encodeURIComponent(insights?.range.to.slice(0, 10) ?? "")}`;

  return (
    <DxcPanel
      title="آمار بازدید مقاله"
      className="mb-6"
      description={
        <>
          مسیر عمومی{" "}
          <span dir="ltr" className="font-mono text-xs">
            {path}
          </span>
          {" · "}
          <Link
            href={trafficHref || "/analytics/traffic"}
            className="text-brand-500 hover:underline"
          >
            ترافیک کل سایت
          </Link>
        </>
      }
    >
      {!insights ? (
        <DxcEmptyState
          title="آمار در دسترس نیست"
          description="API تحلیل مسیر پاسخ نداد؛ بعداً دوباره باز کنید."
        />
      ) : insights.summary.pageViews === 0 ? (
        <DxcEmptyState
          title="هنوز بازدیدی ثبت نشده"
          description="بعد از انتشار، بازدیدهای first-party و کانال ورودی (گوگل، اینستاگرام، تلگرام و…) اینجا می‌آید."
        />
      ) : (
        <div className="space-y-5">
          <DxcMetricGrid>
            <DxcMetricCard
              label="بازدید صفحه"
              value={insights.summary.pageViews.toLocaleString("fa-IR")}
            />
            <DxcMetricCard
              label="نشست"
              value={insights.summary.sessions.toLocaleString("fa-IR")}
            />
            <DxcMetricCard
              label="بازدیدکننده (تقریبی)"
              value={insights.summary.uniqueVisitorsApprox.toLocaleString(
                "fa-IR",
              )}
            />
          </DxcMetricGrid>

          <div className="grid gap-5 xl:grid-cols-2">
            <div>
              <h3 className="mb-2 text-sm font-semibold text-gray-800 dark:text-white/90">
                از کجا آمدند؟
              </h3>
              {insights.channelBreakdown.length === 0 ? (
                <DxcEmptyState title="بدون کانال" />
              ) : (
                <DxcDataTable headers={["کانال", "بازدید"]}>
                  {insights.channelBreakdown.map((row) => (
                    <DxcRow
                      key={row.channel}
                      cells={[
                        row.label,
                        row.views.toLocaleString("fa-IR"),
                      ]}
                    />
                  ))}
                </DxcDataTable>
              )}
            </div>
            <div>
              <h3 className="mb-2 text-sm font-semibold text-gray-800 dark:text-white/90">
                دامنه‌های ارجاع
              </h3>
              {insights.referrerHosts.length === 0 ? (
                <DxcEmptyState title="بدون referrer خارجی" />
              ) : (
                <DxcDataTable headers={["دامنه", "بازدید"]}>
                  {insights.referrerHosts.map((row) => (
                    <DxcRow
                      key={row.host}
                      cells={[row.host, row.views.toLocaleString("fa-IR")]}
                    />
                  ))}
                </DxcDataTable>
              )}
            </div>
          </div>

          {insights.sourceBreakdown.length > 0 ? (
            <div>
              <h3 className="mb-2 text-sm font-semibold text-gray-800 dark:text-white/90">
                utm_source
              </h3>
              <DxcDataTable headers={["source", "بازدید"]}>
                {insights.sourceBreakdown.map((row) => (
                  <DxcRow
                    key={row.source}
                    cells={[row.source, row.views.toLocaleString("fa-IR")]}
                  />
                ))}
              </DxcDataTable>
            </div>
          ) : null}
        </div>
      )}
    </DxcPanel>
  );
}
