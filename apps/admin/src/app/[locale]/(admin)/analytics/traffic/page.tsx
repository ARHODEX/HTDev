import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
import { DxcDonutChart, DxcLineChart } from "@/components/dxc/admin-charts";
import { TrafficUtmBuilder } from "@/components/dxc/traffic-utm-builder";
import {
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
import { fetchAdminTraffic, formatDateFa } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";
import { Link } from "@/i18n/navigation";

type SearchParams = Promise<{
  from?: string;
  to?: string;
  channel?: string;
}>;

function CHANNEL_FILTERS(locale: string): Array<{ id: string; label: string }> {
  return [
  { id: "", label: copy(locale, "m7e37ce46897e") },
  { id: "google", label: copy(locale, "m80b5b4bba547") },
  { id: "instagram", label: copy(locale, "mca3e88ea4ef0") },
  { id: "telegram", label: copy(locale, "mee497d721e02") },
  { id: "youtube", label: copy(locale, "me45fc9968571") },
  { id: "x", label: copy(locale, "mdd8f0cdc6d7f") },
  { id: "linkedin", label: copy(locale, "m0b6490a37c29") },
  { id: "facebook", label: copy(locale, "m0166dfbf9cdc") },
  { id: "email", label: copy(locale, "mf1ad423d68cf") },
  { id: "sms", label: copy(locale, "m79d5dcaa4fa4") },
  { id: "referral", label: copy(locale, "mf9ee0eecb7b3") },
  { id: "direct", label: copy(locale, "m984d8935fde1") },
];
}

function defaultRange() {
  const to = new Date();
  const from = new Date(
    Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate() - 6),
  );
  return {
    from: from.toISOString().slice(0, 10),
    to: to.toISOString().slice(0, 10),
  };
}

function isPageView(eventName: string) {
  return eventName === "page_view" || eventName === "landing_page_view";
}

export default async function TrafficPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const locale = await getLocale();

  await requireAdminPage("/analytics/traffic");
  const sp = await searchParams;
  const fb = defaultRange();
  const from = sp.from || fb.from;
  const to = sp.to || fb.to;
  const channel = sp.channel?.trim() || undefined;
  const data = await fetchAdminTraffic({ from, to, channel });

  const pageViewSeries =
    data?.activity
      .reduce<Record<string, number>>((acc, row) => {
        const day = row.occurredAt.slice(0, 10);
        if (isPageView(row.eventName)) acc[day] = (acc[day] ?? 0) + 1;
        return acc;
      }, {}) ?? {};
  const series = Object.entries(pageViewSeries)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, value]) => ({ date, value }));

  const channelItems =
    data?.channelBreakdown?.map((c) => ({
      label: c.label,
      value: c.sessions,
    })) ?? [];

  const clearHref = `/analytics/traffic?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;

  return (
    <div>
      <DxcPageHeader
        title={copy(locale, "m5524046de91b")}
        description={copy(locale, "macb67d75a4e1")}
      />

      <DxcFilterBar
        hint={copy(locale, "m9fa4548472d0")}
        clearHref={channel ? clearHref : undefined}
      >
        <DxcFilterField label={copy(locale, "m46e7250c7aa8")}>
          <Input type="date" name="from" defaultValue={from} />
        </DxcFilterField>
        <DxcFilterField label={copy(locale, "m1669071d7a44")}>
          <Input type="date" name="to" defaultValue={to} />
        </DxcFilterField>
        <DxcFilterField label={copy(locale, "m44a20123a410")}>
          <select
            name="channel"
            defaultValue={channel ?? ""}
            className="h-11 w-full rounded-lg border border-gray-200 bg-transparent px-3 text-sm dark:border-gray-800"
          >
            {CHANNEL_FILTERS(locale).map((c) => (
              <option key={c.id || "all"} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </DxcFilterField>
      </DxcFilterBar>

      {!data ? (
        <DxcErrorState title={copy(locale, "mb6f51cadc402")} description={copy(locale, "mc76578e05237")} />
      ) : (
        <>
          {channel ? (
            <p className="mb-4 text-sm text-brand-600 dark:text-brand-300">
              {copy(locale, "md55df3dec80d")}{" "}
              {CHANNEL_FILTERS(locale).find((c) => c.id === channel)?.label ?? channel}
              {" · "}
              <Link href={clearHref} className="underline-offset-2 hover:underline">
                {copy(locale, "m82900e6f87b9")}</Link>
            </p>
          ) : null}

          <DxcMetricGrid>
            <DxcMetricCard
              label={copy(locale, "mb6ad65f6dfed")}
              value={data.summary.pageViews.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}
            />
            <DxcMetricCard
              label={copy(locale, "m4c3690d673bb")}
              value={data.summary.sessions.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}
            />
            <DxcMetricCard
              label={copy(locale, "m99aa6928ceac")}
              value={data.summary.uniqueVisitorsApprox.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}
            />
          </DxcMetricGrid>

          <div className="my-6 grid gap-6 xl:grid-cols-2">
            <DxcDonutChart
              title={copy(locale, "mf1f7052ee348")}
              description={copy(locale, "m0dc1c329a329")}
              items={channelItems}
              valueSuffix={copy(locale, "m4c3690d673bb")}
              emptyLabel={copy(locale, "mf600c7266369")}
            />
            <DxcPanel title={copy(locale, "md89be430e990")}>
              <TrafficUtmBuilder />
            </DxcPanel>
          </div>

          <DxcLineChart
            title={copy(locale, "mb16c910c2e10")}
            series={series}
          />

          <div className="my-6 grid gap-6 xl:grid-cols-2">
            <DxcPanel title={copy(locale, "mf14de6d8580d")}>
              {!data.channelBreakdown?.length ? (
                <DxcEmptyState title={copy(locale, "me67f3ce207ee")} />
              ) : (
                <DxcDataTable headers={[copy(locale, "m44a20123a410"), copy(locale, "m4c3690d673bb")]}>
                  {data.channelBreakdown.map((row) => (
                    <DxcRow
                      key={row.channel}
                      cells={[
                        <Link
                          key="ch"
                          href={`/analytics/traffic?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&channel=${encodeURIComponent(row.channel)}`}
                          className="text-brand-600 hover:underline dark:text-brand-300"
                        >
                          {row.label}
                        </Link>,
                        row.sessions.toLocaleString(locale === "en" ? "en-US" : "fa-IR"),
                      ]}
                    />
                  ))}
                </DxcDataTable>
              )}
            </DxcPanel>

            <DxcPanel title={copy(locale, "ma4b46629697c")}>
              {!data.campaignBreakdown?.length ? (
                <DxcEmptyState
                  title={copy(locale, "m7c4b48a483e8")}
                  description={copy(locale, "m296bf294808f")}
                />
              ) : (
                <DxcDataTable headers={[copy(locale, "m6cae1a9c5a0a"), copy(locale, "mbdc5d2c900a3"), "medium", copy(locale, "m4c3690d673bb")]}>
                  {data.campaignBreakdown.map((row, i) => (
                    <DxcRow
                      key={`${row.campaign}-${i}`}
                      cells={[
                        row.campaign,
                        row.source,
                        row.medium,
                        row.sessions.toLocaleString(locale === "en" ? "en-US" : "fa-IR"),
                      ]}
                    />
                  ))}
                </DxcDataTable>
              )}
            </DxcPanel>
          </div>

          <div className="my-6 grid gap-6 xl:grid-cols-2">
            <DxcPanel title={copy(locale, "mb0ac914a7d6f")}>
              {!data.referrerHosts?.length ? (
                <DxcEmptyState title={copy(locale, "mdc59e39a9d94")} />
              ) : (
                <DxcDataTable headers={[copy(locale, "mecb3db892bda"), copy(locale, "m4c3690d673bb")]}>
                  {data.referrerHosts.map((row) => (
                    <DxcRow
                      key={row.host}
                      cells={[row.host, row.sessions.toLocaleString(locale === "en" ? "en-US" : "fa-IR")]}
                    />
                  ))}
                </DxcDataTable>
              )}
            </DxcPanel>

            <DxcPanel title={copy(locale, "m76a64cc1ad5f")}>
              {!data.sourceBreakdown?.length ? (
                <DxcEmptyState title={copy(locale, "m64c912fb5ab2")} />
              ) : (
                <DxcDataTable headers={["source", copy(locale, "m4c3690d673bb")]}>
                  {data.sourceBreakdown.map((row) => (
                    <DxcRow
                      key={row.source}
                      cells={[row.source, row.sessions.toLocaleString(locale === "en" ? "en-US" : "fa-IR")]}
                    />
                  ))}
                </DxcDataTable>
              )}
            </DxcPanel>
          </div>

          <DxcPanel title={copy(locale, "me2dbfc87f80d")} className="my-6">
            {data.topPages.length === 0 ? (
              <DxcEmptyState title={copy(locale, "m0965e51ad372")} />
            ) : (
              <DxcDataTable headers={[copy(locale, "ma2a1682c8d55"), copy(locale, "m61746c26ea56")]}>
                {data.topPages.map((p, i) => (
                  <DxcRow
                    key={i}
                    cells={[p.path ?? "—", p.views.toLocaleString(locale === "en" ? "en-US" : "fa-IR")]}
                  />
                ))}
              </DxcDataTable>
            )}
          </DxcPanel>

          <DxcPanel title={copy(locale, "mbac1b46721a6")}>
            {data.activity.length === 0 ? (
              <DxcEmptyState title={copy(locale, "m86a303462c46")} />
            ) : (
              <DxcDataTable
                headers={[copy(locale, "m0890e940239c"), copy(locale, "m9ef7bc343f99"), copy(locale, "ma2a1682c8d55"), copy(locale, "mbdc5d2c900a3"), copy(locale, "me28c268322f4"), copy(locale, "m32398f044b55")]}
              >
                {data.activity.slice(0, 50).map((row) => (
                  <DxcRow
                    key={row.id}
                    cells={[
                      formatDateFa(locale, row.occurredAt),
                      row.eventName,
                      row.pagePath ?? "—",
                      row.source ?? "—",
                      row.referrer ?? "—",
                      row.userLabel || row.username || "—",
                    ]}
                  />
                ))}
              </DxcDataTable>
            )}
          </DxcPanel>
        </>
      )}
    </div>
  );
}
