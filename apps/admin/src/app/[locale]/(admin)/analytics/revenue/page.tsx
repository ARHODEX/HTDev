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
import {
  fetchAdminRevenueAnalytics,
  formatDateFa,
} from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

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

  return (
    <div>
      <DxcPageHeader
        title="تحلیل درآمد"
        description="ارزش سفارش، پرداخت و بازگشت در بازه."
        actions={
          <DxcFilterBar>
            <Input type="date" name="from" defaultValue={from} />
            <Input type="date" name="to" defaultValue={to} />
          </DxcFilterBar>
        }
      />
      <p className="mb-4 text-sm text-gray-500">
        {formatDateFa(from)} — {formatDateFa(to)}
      </p>

      {!data ? (
        <DxcErrorState title="خطا" description="دریافت درآمد ممکن نشد." />
      ) : (
        <>
          <DxcMetricGrid>
            <DxcMetricCard
              label="ارزش خالص سفارش"
              value={`${data.summary.netOrderValueToman.toLocaleString("fa-IR")} تومان`}
            />
            <DxcMetricCard
              label="سفارش پرداخت‌شده"
              value={data.summary.paidOrders}
            />
            <DxcMetricCard
              label="میانگین سفارش"
              value={`${data.summary.averageOrderValueToman.toLocaleString("fa-IR")} تومان`}
            />
          </DxcMetricGrid>

          <DxcLineChart
            title="ارزش پرداخت‌شده روزانه"
            series={data.daily.map((d) => ({
              date: d.date,
              value: d.paidOrderValueToman,
            }))}
            valueSuffix=" تومان"
          />

          <DxcPanel title="دوره‌ها" className="mt-6">
            {data.courses.length === 0 ? (
              <DxcEmptyState title="بدون فروش دوره" />
            ) : (
              <DxcDataTable headers={["دوره", "پرداخت‌شده", "سفارش"]}>
                {data.courses.map((c) => (
                  <DxcRow
                    key={c.courseId}
                    cells={[
                      c.title,
                      `${c.paidOrderValueToman.toLocaleString("fa-IR")} تومان`,
                      c.paidOrders,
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