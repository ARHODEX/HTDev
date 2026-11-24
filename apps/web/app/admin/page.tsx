import { requireAdminPage } from "../../components/admin/require-owner";
import Link from "next/link";
import { BarBreakdown, LineChart } from "../../components/admin/charts";
import { AdminLiveBadge } from "../../components/admin/live-badge";
import {
  AdminChartContainer,
  AdminEmptyState,
  AdminErrorState,
  AdminMetricCard,
  AdminPageContainer,
  AdminPageHeader,
  AdminSectionHeader,
  AdminSurface,
} from "../../components/admin/control/primitives";
import {
  fetchAdminActivity,
  fetchAdminAnalytics,
  formatDateFa,
  formatTomanFa,
} from "../../lib/admin";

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
  await requireAdminPage("/admin");
  const sp = await searchParams;
  const fallback = defaultRange();
  const from = sp.from || fallback.from;
  const to = sp.to || fallback.to;
  const [data, activity] = await Promise.all([
    fetchAdminAnalytics({ from, to }),
    fetchAdminActivity(),
  ]);

  return (
    <AdminPageContainer className="dxc-dash">
      <section className="admin-page" aria-labelledby="admin-dash-heading">
        <AdminPageHeader
          titleId="admin-dash-heading"
          eyebrow="DXCode Control"
          title="مرکز فرمان"
          description="نمای عملیاتی واقعی از پایگاه‌داده — بدون شاخص ساختگی."
          meta={
            <p className="dxc-page-desc" style={{ marginTop: 8 }}>
              بازه: {formatDateFa(from)} تا {formatDateFa(to)} <AdminLiveBadge />
            </p>
          }
          actions={
            <form className="admin-range" method="get">
              <p className="admin-range__legend">بازهٔ گزارش</p>
              <div className="admin-range__fields">
                <label>
                  <span>از تاریخ</span>
                  <input type="date" name="from" defaultValue={from} />
                  <em>{formatDateFa(from)}</em>
                </label>
                <label>
                  <span>تا تاریخ</span>
                  <input type="date" name="to" defaultValue={to} />
                  <em>{formatDateFa(to)}</em>
                </label>
              </div>
              <button type="submit" className="admin-range__submit">
                اعمال بازه
              </button>
            </form>
          }
        />

        <div className="dxc-banner" role="note">
          <strong>محدودهٔ اندازه‌گیری</strong>
          DAU/WAU/MAU، نرخ تکمیل درس، مدت تماشا، و متریک‌های GA4/GSC فعلاً در دسترس
          نیستند. ترافیک first-party و نشست آنلاین از مسیرهای تحلیل؛ امنیت از مرکز
          امنیت.
        </div>

        {!data ? (
          <AdminErrorState
            title="بارگذاری داشبورد ناموفق بود"
            description="دریافت آمار از `/admin/analytics/dashboard` ممکن نشد."
          />
        ) : (
          <>
            <div className="dxc-kpi-grid" aria-label="شاخص‌های بازه">
              {data.summary.revenueToman !== null ? (
                <AdminMetricCard
                  label="درآمد پرداخت‌شده"
                  value={formatTomanFa(data.summary.revenueToman)}
                  hint="جمع سفارش‌های PAID"
                  href="/admin/analytics/revenue"
                  tone="cobalt"
                  icon="﷼"
                />
              ) : null}
              <AdminMetricCard
                label="سفارش‌های پرداخت‌شده"
                value={data.summary.paidOrders.toLocaleString("fa-IR")}
                href="/admin/orders"
                tone="cyan"
                icon="سف"
              />
              <AdminMetricCard
                label="کاربران جدید"
                value={data.summary.newUsers.toLocaleString("fa-IR")}
                href="/admin/customers"
                tone="success"
                icon="کار"
              />
              <AdminMetricCard
                label="دوره‌های منتشرشده"
                value={data.summary.publishedCourses.toLocaleString("fa-IR")}
                href="/admin/courses"
                icon="در"
              />
              <AdminMetricCard
                label="تیکت‌های باز"
                value={data.summary.openTickets.toLocaleString("fa-IR")}
                href="/admin/tickets"
                tone={data.summary.openTickets > 0 ? "warning" : "neutral"}
                icon="تک"
              />
              <AdminMetricCard
                label="صف صدور لایسنس"
                value={data.summary.pendingProvisioning.toLocaleString("fa-IR")}
                hint="SpotPlayer"
                href="/admin/spotplayer"
                tone={
                  data.summary.pendingProvisioning > 0 ? "danger" : "neutral"
                }
                icon="لا"
              />
            </div>

            <AdminSurface>
              <AdminSectionHeader
                title="میانبرهای عملیاتی"
                description="دسترسی سریع به صف‌های روزمره."
              />
              <div className="dxc-quick-actions" aria-label="میانبرها">
                <Link href="/admin/orders">سفارش‌ها</Link>
                <Link href="/admin/courses">دوره‌ها</Link>
                <Link href="/admin/tickets">تیکت‌ها</Link>
                <Link href="/admin/ai-studio">AI Studio</Link>
                <Link href="/admin/analytics/revenue">تحلیل درآمد</Link>
                <Link href="/admin/instructor-sessions">بازبینی جلسات</Link>
                <Link href="/admin/vod-ops">عملیات VOD</Link>
                <Link href="/admin/activity">گزارش فعالیت</Link>
              </div>
            </AdminSurface>

            <div className="dxc-dash-split">
              {data.summary.revenueToman !== null ? (
                <AdminChartContainer
                  title="روند درآمد روزانه"
                  description="مقادیر به هزارتومن گرد شده‌اند."
                >
                  <LineChart
                    chartId="revenue"
                    title="درآمد روزانه (هزارتومن)"
                    series={data.series.revenueByDay.map((point) => ({
                      ...point,
                      value: Math.round(point.value / 1000),
                    }))}
                    valueSuffix=" هزارتومن"
                  />
                </AdminChartContainer>
              ) : null}

              <AdminSurface>
                <AdminSectionHeader
                  title="آخرین اقدامات"
                  description="ممیزی مدیران"
                  actions={
                    <Link href="/admin/activity" className="dxc-row-actions__btn">
                      همه
                    </Link>
                  }
                />
                {!activity ? (
                  <AdminErrorState
                    title="فعالیت در دسترس نیست"
                    description="خواندن `/admin/activity` ناموفق بود."
                  />
                ) : activity.items.length === 0 ? (
                  <AdminEmptyState
                    title="هنوز فعالیتی ثبت نشده"
                    description="پس از عملیات مدیریتی، رخدادها اینجا دیده می‌شوند."
                  />
                ) : (
                  <ul className="dxc-activity">
                    {activity.items.slice(0, 8).map((row) => (
                      <li key={row.id}>
                        <p className="dxc-activity__summary">{row.summary}</p>
                        <p className="dxc-activity__meta">
                          {row.actor?.displayName ||
                            row.actor?.username ||
                            "سیستم"}{" "}
                          · {formatDateFa(row.createdAt)} · {row.action}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </AdminSurface>
            </div>

            <div className="admin-charts-grid">
              <AdminChartContainer title="سفارش‌های پرداخت‌شده روزانه">
                <LineChart
                  chartId="orders"
                  title="سفارش‌های پرداخت‌شده روزانه"
                  series={data.series.ordersByDay}
                />
              </AdminChartContainer>
              <AdminChartContainer title="ثبت‌نام کاربران روزانه">
                <LineChart
                  chartId="users"
                  title="ثبت‌نام کاربران روزانه"
                  series={data.series.usersByDay}
                />
              </AdminChartContainer>
              <AdminChartContainer title="سفارش‌ها بر اساس وضعیت">
                <BarBreakdown
                  title="سفارش‌ها بر اساس وضعیت"
                  kind="orders"
                  items={data.breakdowns.ordersByStatus}
                />
              </AdminChartContainer>
              <AdminChartContainer title="دوره‌ها بر اساس انتشار">
                <BarBreakdown
                  title="دوره‌ها بر اساس انتشار"
                  kind="courses"
                  items={data.breakdowns.coursesByPublication}
                />
              </AdminChartContainer>
              <AdminChartContainer title="تیکت‌ها بر اساس وضعیت">
                <BarBreakdown
                  title="تیکت‌ها بر اساس وضعیت"
                  kind="tickets"
                  items={data.breakdowns.ticketsByStatus}
                />
              </AdminChartContainer>
              <AdminChartContainer title="لایسنس اسپات‌پلیر">
                <BarBreakdown
                  title="لایسنس اسپات‌پلیر"
                  kind="provisioning"
                  items={data.breakdowns.provisioningByStatus}
                />
              </AdminChartContainer>
            </div>
          </>
        )}
      </section>
    </AdminPageContainer>
  );
}
