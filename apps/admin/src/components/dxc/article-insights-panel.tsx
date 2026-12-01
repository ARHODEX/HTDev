import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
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

export async function ArticleInsightsPanel({
  slug,
  insights,
}: {
  slug: string;
  insights: AdminPathInsights | null;
}) {
  const locale = await getLocale();

  const path = `/journal/${slug}`;
  const trafficHref = `/analytics/traffic?from=${encodeURIComponent(
    insights?.range.from.slice(0, 10) ?? "",
  )}&to=${encodeURIComponent(insights?.range.to.slice(0, 10) ?? "")}`;

  return (
    <DxcPanel
      title={copy(locale, "m6ed4b7dd85c9")}
      className="mb-6"
      description={
        <>
          {copy(locale, "m95aa7a92464b")}{" "}
          <span dir="ltr" className="font-mono text-xs">
            {path}
          </span>
          {" · "}
          <Link
            href={trafficHref || "/analytics/traffic"}
            className="text-brand-500 hover:underline"
          >
            {copy(locale, "m0ebca99ec2ce")}</Link>
        </>
      }
    >
      {!insights ? (
        <DxcEmptyState
          title={copy(locale, "mbf734e271202")}
          description={copy(locale, "mb28be5e0065b")}
        />
      ) : insights.summary.pageViews === 0 ? (
        <DxcEmptyState
          title={copy(locale, "mdf915adccc61")}
          description={copy(locale, "m78f170bcb420")}
        />
      ) : (
        <div className="space-y-5">
          <DxcMetricGrid>
            <DxcMetricCard
              label={copy(locale, "mb6ad65f6dfed")}
              value={insights.summary.pageViews.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}
            />
            <DxcMetricCard
              label={copy(locale, "m4c3690d673bb")}
              value={insights.summary.sessions.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}
            />
            <DxcMetricCard
              label={copy(locale, "m99aa6928ceac")}
              value={insights.summary.uniqueVisitorsApprox.toLocaleString(
                locale === "en" ? "en-US" : "fa-IR",
              )}
            />
          </DxcMetricGrid>

          <div className="grid gap-5 xl:grid-cols-2">
            <div>
              <h3 className="mb-2 text-sm font-semibold text-gray-800 dark:text-white/90">
                {copy(locale, "mbcea2cc2621d")}</h3>
              {insights.channelBreakdown.length === 0 ? (
                <DxcEmptyState title={copy(locale, "me67f3ce207ee")} />
              ) : (
                <DxcDataTable headers={[copy(locale, "m44a20123a410"), copy(locale, "m61746c26ea56")]}>
                  {insights.channelBreakdown.map((row) => (
                    <DxcRow
                      key={row.channel}
                      cells={[
                        row.label,
                        row.views.toLocaleString(locale === "en" ? "en-US" : "fa-IR"),
                      ]}
                    />
                  ))}
                </DxcDataTable>
              )}
            </div>
            <div>
              <h3 className="mb-2 text-sm font-semibold text-gray-800 dark:text-white/90">
                {copy(locale, "mb100967cedfb")}</h3>
              {insights.referrerHosts.length === 0 ? (
                <DxcEmptyState title={copy(locale, "mdc59e39a9d94")} />
              ) : (
                <DxcDataTable headers={[copy(locale, "mecb3db892bda"), copy(locale, "m61746c26ea56")]}>
                  {insights.referrerHosts.map((row) => (
                    <DxcRow
                      key={row.host}
                      cells={[row.host, row.views.toLocaleString(locale === "en" ? "en-US" : "fa-IR")]}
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
              <DxcDataTable headers={["source", copy(locale, "m61746c26ea56")]}>
                {insights.sourceBreakdown.map((row) => (
                  <DxcRow
                    key={row.source}
                    cells={[row.source, row.views.toLocaleString(locale === "en" ? "en-US" : "fa-IR")]}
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
