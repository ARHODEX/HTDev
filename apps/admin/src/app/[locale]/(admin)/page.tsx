import {
  DxcBarBreakdownChart,
  DxcLineChart,
} from "@/components/dxc/admin-charts";
import {
  DxcEmptyState,
  DxcErrorState,
  DxcFilterBar,
  DxcMetricCard,
  DxcMetricGrid,
  DxcPageHeader,
  DxcPanel,
  DxcRow,
  DxcDataTable,
} from "@/components/dxc/page-kit";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  fetchAdminActivity,
  fetchAdminAnalytics,
  formatDateFa,
  formatTomanFa,
} from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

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

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  await requireAdminPage("/");
  const sp = await searchParams;
  const fallback = defaultRange();
  const from = sp.from || fallback.from;
  const to = sp.to || fallback.to;
  const [data, activity] = await Promise.all([
    fetchAdminAnalytics({ from, to }),
    fetchAdminActivity({ pageSize: 8 }),
  ]);

  return (
    <div>
      <DxcPageHeader
        eyebrow="DXCode Control"
        title="مرکز فرمان"
        description="نمای عملیاتی واقعی از پایگاه‌داده — بدون شاخص ساختگی."
        actions={
          <DxcFilterBar>
            <div className="flex flex-col gap-1">
              <label className="text-theme-xs text-gray-500">از</label>
              <Input type="date" name="from" defaultValue={from} />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-theme-xs text-gray-500">تا</label>
              <Input type="date" name="to" defaultValue={to} />
            </div>
          </DxcFilterBar>
        }
      />
      <p className="mb-4 text-sm text-gray-500">
        بازه: {formatDateFa(from)} تا {formatDateFa(to)}
      </p>

      {!data ? (
        <DxcErrorState
          title="بارگذاری داشبورد ناموفق بود"
          description="دریافت آمار از `/admin/analytics/dashboard` ممکن نشد."
        />
      ) : (
        <>
          <DxcMetricGrid>
            {data.summary.revenueToman !== null ? (
              <DxcMetricCard
                label="درآمد پرداخت‌شده"
                value={formatTomanFa(data.summary.revenueToman)}
                hint="جمع سفارش‌های PAID"
              />
            ) : null}
            <DxcMetricCard
              label="سفارش‌های پرداخت‌شده"
              value={data.summary.paidOrders.toLocaleString("fa-IR")}
            />
            <DxcMetricCard
              label="کاربران جدید"
              value={data.summary.newUsers.toLocaleString("fa-IR")}
            />
            <DxcMetricCard
              label="دوره‌های منتشرشده"
              value={data.summary.publishedCourses.toLocaleString("fa-IR")}
            />
            <DxcMetricCard
              label="تیکت‌های باز"
              value={data.summary.openTickets.toLocaleString("fa-IR")}
            />
            <DxcMetricCard
              label="صف صدور لایسنس"
              value={data.summary.pendingProvisioning.toLocaleString("fa-IR")}
            />
          </DxcMetricGrid>

          <DxcPanel title="میانبرهای عملیاتی" className="mb-6">
            <div className="flex flex-wrap gap-2">
              {[
                ["/orders", "سفارش‌ها"],
                ["/courses", "دوره‌ها"],
                ["/tickets", "تیکت‌ها"],
                ["/ai-studio", "AI Studio"],
                ["/analytics/revenue", "تحلیل درآمد"],
                ["/activity", "فعالیت"],
              ].map(([href, label]) => (
                <Link key={href} href={href}>
                  <Button variant="outline" size="sm" type="button">
                    {label}
                  </Button>
                </Link>
              ))}
            </div>
          </DxcPanel>

          <div className="mb-6 grid grid-cols-1 gap-4 xl:grid-cols-2">
            {data.summary.revenueToman !== null ? (
              <DxcLineChart
                title="روند درآمد روزانه"
                description="مقادیر به هزارتومن گرد شده‌اند."
                series={data.series.revenueByDay.map((point) => ({
                  ...point,
                  value: Math.round(point.value / 1000),
                }))}
                valueSuffix=" هزارتومن"
              />
            ) : null}
            <DxcPanel title="آخرین اقدامات">
              {!activity ? (
                <DxcErrorState title="فعالیت در دسترس نیست" />
              ) : activity.items.length === 0 ? (
                <DxcEmptyState title="هنوز فعالیتی ثبت نشده" />
              ) : (
                <DxcDataTable headers={["خلاصه", "زمان", "اقدام"]}>
                  {activity.items.map((row) => (
                    <DxcRow
                      key={row.id}
                      cells={[
                        row.summary,
                        formatDateFa(row.createdAt),
                        row.action,
                      ]}
                    />
                  ))}
                </DxcDataTable>
              )}
            </DxcPanel>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <DxcLineChart
              title="سفارش‌های پرداخت‌شده روزانه"
              series={data.series.ordersByDay}
            />
            <DxcLineChart
              title="ثبت‌نام کاربران روزانه"
              series={data.series.usersByDay}
            />
            <DxcBarBreakdownChart
              title="سفارش‌ها بر اساس وضعیت"
              kind="orders"
              items={data.breakdowns.ordersByStatus}
            />
            <DxcBarBreakdownChart
              title="دوره‌ها بر اساس انتشار"
              kind="courses"
              items={data.breakdowns.coursesByPublication}
            />
            <DxcBarBreakdownChart
              title="تیکت‌ها بر اساس وضعیت"
              kind="tickets"
              items={data.breakdowns.ticketsByStatus}
            />
            <DxcBarBreakdownChart
              title="لایسنس اسپات‌پلیر"
              kind="provisioning"
              items={data.breakdowns.provisioningByStatus}
            />
          </div>
        </>
      )}
    </div>
  );
}
