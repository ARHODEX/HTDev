import { DxcLineChart } from "@/components/dxc/admin-charts";
import {
  DxcDataTable,
  DxcEmptyState,
  DxcErrorState,
  DxcFilterBar,
  DxcMetricCard,
  DxcMetricGrid,
  DxcPageHeader,
  DxcPanel,
  DxcRow,
} from "@/components/dxc/page-kit";
import { Input } from "@/components/ui/input";
import { fetchAdminTraffic, formatDateFa } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

type SearchParams = Promise<{ from?: string; to?: string }>;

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
  const data = await fetchAdminTraffic({ from, to });

  const pageViewSeries =
    data?.activity
      .reduce<Record<string, number>>((acc, row) => {
        const day = row.occurredAt.slice(0, 10);
        if (row.eventName === "PAGE_VIEW") acc[day] = (acc[day] ?? 0) + 1;
        return acc;
      }, {}) ?? {};
  const series = Object.entries(pageViewSeries).map(([date, value]) => ({
    date,
    value,
  }));

  return (
    <div>
      <DxcPageHeader
        title="ترافیک سایت"
        description="تجمیع first-party — نه GA4."
        actions={
          <DxcFilterBar>
            <Input type="date" name="from" defaultValue={from} />
            <Input type="date" name="to" defaultValue={to} />
          </DxcFilterBar>
        }
      />

      {!data ? (
        <DxcErrorState title="خطا" description="دریافت ترافیک ممکن نشد." />
      ) : (
        <>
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

          <DxcLineChart
            title="بازدید صفحه روزانه (از لاگ رویداد)"
            series={series}
          />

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
              <DxcDataTable headers={["زمان", "رویداد", "مسیر", "کاربر"]}>
                {data.activity.slice(0, 50).map((row) => (
                  <DxcRow
                    key={row.id}
                    cells={[
                      formatDateFa(row.occurredAt),
                      row.eventName,
                      row.pagePath ?? "—",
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