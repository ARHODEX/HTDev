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

const CHANNEL_FILTERS: Array<{ id: string; label: string }> = [
  { id: "", label: "همه کانال‌ها" },
  { id: "google", label: "گوگل" },
  { id: "instagram", label: "اینستاگرام" },
  { id: "telegram", label: "تلگرام" },
  { id: "youtube", label: "یوتیوب" },
  { id: "x", label: "ایکس" },
  { id: "linkedin", label: "لینکدین" },
  { id: "facebook", label: "فیسبوک" },
  { id: "email", label: "ایمیل" },
  { id: "sms", label: "پیامک" },
  { id: "referral", label: "ارجاع وب" },
  { id: "direct", label: "مستقیم" },
];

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
        title="ترافیک سایت"
        description="تجمیع first-party — کانال‌های گوگل، اینستاگرام، تلگرام و… از UTM و referrer."
      />

      <DxcFilterBar
        hint="بازه و کانال ورودی را فیلتر کنید."
        clearHref={channel ? clearHref : undefined}
      >
        <DxcFilterField label="از تاریخ">
          <Input type="date" name="from" defaultValue={from} />
        </DxcFilterField>
        <DxcFilterField label="تا تاریخ">
          <Input type="date" name="to" defaultValue={to} />
        </DxcFilterField>
        <DxcFilterField label="کانال">
          <select
            name="channel"
            defaultValue={channel ?? ""}
            className="h-11 w-full rounded-lg border border-gray-200 bg-transparent px-3 text-sm dark:border-gray-800"
          >
            {CHANNEL_FILTERS.map((c) => (
              <option key={c.id || "all"} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </DxcFilterField>
      </DxcFilterBar>

      {!data ? (
        <DxcErrorState title="خطا" description="دریافت ترافیک ممکن نشد." />
      ) : (
        <>
          {channel ? (
            <p className="mb-4 text-sm text-brand-600 dark:text-brand-300">
              فیلتر کانال:{" "}
              {CHANNEL_FILTERS.find((c) => c.id === channel)?.label ?? channel}
              {" · "}
              <Link href={clearHref} className="underline-offset-2 hover:underline">
                برداشتن فیلتر
              </Link>
            </p>
          ) : null}

          <DxcMetricGrid>
            <DxcMetricCard
              label="بازدید صفحه"
              value={data.summary.pageViews.toLocaleString("fa-IR")}
            />
            <DxcMetricCard
              label="نشست"
              value={data.summary.sessions.toLocaleString("fa-IR")}
            />
            <DxcMetricCard
              label="بازدیدکننده (تقریبی)"
              value={data.summary.uniqueVisitorsApprox.toLocaleString("fa-IR")}
            />
          </DxcMetricGrid>

          <div className="my-6 grid gap-6 xl:grid-cols-2">
            <DxcDonutChart
              title="سهم کانال‌های ورودی"
              description="گوگل، شبکه‌های اجتماعی، مستقیم و ارجاع"
              items={channelItems}
              valueSuffix=" نشست"
              emptyLabel="در این بازه کانالی ثبت نشده"
            />
            <DxcPanel title="مدیریت لینک کمپین (UTM)">
              <TrafficUtmBuilder />
            </DxcPanel>
          </div>

          <DxcLineChart
            title="بازدید صفحه روزانه (از لاگ رویداد)"
            series={series}
          />

          <div className="my-6 grid gap-6 xl:grid-cols-2">
            <DxcPanel title="کانال‌ها">
              {!data.channelBreakdown?.length ? (
                <DxcEmptyState title="بدون کانال" />
              ) : (
                <DxcDataTable headers={["کانال", "نشست"]}>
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
                        row.sessions.toLocaleString("fa-IR"),
                      ]}
                    />
                  ))}
                </DxcDataTable>
              )}
            </DxcPanel>

            <DxcPanel title="کمپین‌ها (utm_campaign)">
              {!data.campaignBreakdown?.length ? (
                <DxcEmptyState
                  title="بدون کمپین"
                  description="با سازندهٔ لینک بالا utm_campaign بگذارید."
                />
              ) : (
                <DxcDataTable headers={["کمپین", "منبع", "medium", "نشست"]}>
                  {data.campaignBreakdown.map((row, i) => (
                    <DxcRow
                      key={`${row.campaign}-${i}`}
                      cells={[
                        row.campaign,
                        row.source,
                        row.medium,
                        row.sessions.toLocaleString("fa-IR"),
                      ]}
                    />
                  ))}
                </DxcDataTable>
              )}
            </DxcPanel>
          </div>

          <div className="my-6 grid gap-6 xl:grid-cols-2">
            <DxcPanel title="دامنه‌های ارجاع (referrer)">
              {!data.referrerHosts?.length ? (
                <DxcEmptyState title="بدون referrer خارجی" />
              ) : (
                <DxcDataTable headers={["دامنه", "نشست"]}>
                  {data.referrerHosts.map((row) => (
                    <DxcRow
                      key={row.host}
                      cells={[row.host, row.sessions.toLocaleString("fa-IR")]}
                    />
                  ))}
                </DxcDataTable>
              )}
            </DxcPanel>

            <DxcPanel title="utm_source خام">
              {!data.sourceBreakdown?.length ? (
                <DxcEmptyState title="بدون utm_source" />
              ) : (
                <DxcDataTable headers={["source", "نشست"]}>
                  {data.sourceBreakdown.map((row) => (
                    <DxcRow
                      key={row.source}
                      cells={[row.source, row.sessions.toLocaleString("fa-IR")]}
                    />
                  ))}
                </DxcDataTable>
              )}
            </DxcPanel>
          </div>

          <DxcPanel title="صفحات برتر" className="my-6">
            {data.topPages.length === 0 ? (
              <DxcEmptyState title="بدون صفحه" />
            ) : (
              <DxcDataTable headers={["مسیر", "بازدید"]}>
                {data.topPages.map((p, i) => (
                  <DxcRow
                    key={i}
                    cells={[p.path ?? "—", p.views.toLocaleString("fa-IR")]}
                  />
                ))}
              </DxcDataTable>
            )}
          </DxcPanel>

          <DxcPanel title="لاگ اخیر">
            {data.activity.length === 0 ? (
              <DxcEmptyState title="رویدادی نیست" />
            ) : (
              <DxcDataTable
                headers={["زمان", "رویداد", "مسیر", "منبع", "ارجاع", "کاربر"]}
              >
                {data.activity.slice(0, 50).map((row) => (
                  <DxcRow
                    key={row.id}
                    cells={[
                      formatDateFa(row.occurredAt),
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
