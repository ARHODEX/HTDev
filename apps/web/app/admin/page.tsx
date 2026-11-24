import { requireAdminPage } from "../../components/admin/require-owner";
import Link from "next/link";
import { Notice } from "@zharfa/ui";
import { BarBreakdown, LineChart } from "../../components/admin/charts";
import { AdminLiveBadge } from "../../components/admin/live-badge";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminKpiStat,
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
    <AdminPageContainer>
    <section className="admin-page dxc-dash-grid" aria-labelledby="admin-dash-heading">
      <AdminPageHeader
        eyebrow="Command Center"
        title="مرکز فرمان"
        description="شاخص‌های عملیاتی از پایگاه‌دادهٔ واقعی — بدون عدد ساختگی."
        meta={
          <p className="dxc-page-desc" style={{ marginTop: 10 }}>
            بازهٔ شمسی: {formatDateFa(from)} تا {formatDateFa(to)}{" "}
            <AdminLiveBadge />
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

      <Notice tone="information" title="شاخص‌های هنوز اندازه‌گیری‌نشده">
        DAU/WAU/MAU مبتنی بر analytics، نرخ تکمیل درس، مدت تماشای ویدیو، و متریک‌های
        GA4/GSC فعلاً{" "}
        <strong>در دسترس نیستند</strong>. ترافیک first-party در{" "}
        <Link href="/admin/analytics/traffic">ترافیک سایت</Link> و نشست آنلاین در{" "}
        <Link href="/admin/analytics/realtime">فعالیت لحظه‌ای</Link>؛ امنیت در{" "}
        <Link href="/admin/security">مرکز امنیت</Link>. شکاف بازپرداخت↔دسترسی همچنان
        باز است و در Waveهای بعدی پیگیری می‌شود.
      </Notice>

      {!data ? (
        <AdminErrorState
          title="بارگذاری داشبورد ناموفق بود"
          description="دریافت آمار از `/admin/analytics/dashboard` ممکن نشد. نشست ادمین یا API را بررسی کنید."
        />
      ) : (
        <>
          <div className="dxc-kpi-grid" aria-label="شاخص‌های بازه">
            {data.summary.revenueToman !== null ? <AdminKpiStat
              label="درآمد پرداخت‌شده"
              value={formatTomanFa(data.summary.revenueToman)}
              hint="جمع سفارش‌های PAID در بازه"
              href="/admin/analytics/revenue"
              tone="cobalt"
            /> : null}
            <AdminKpiStat
              label="سفارش‌های پرداخت‌شده"
              value={data.summary.paidOrders.toLocaleString("fa-IR")}
              href="/admin/orders"
              tone="cyan"
            />
            <AdminKpiStat
              label="کاربران جدید"
              value={data.summary.newUsers.toLocaleString("fa-IR")}
              href="/admin/customers"
              tone="success"
            />
            <AdminKpiStat
              label="دوره‌های منتشرشده"
              value={data.summary.publishedCourses.toLocaleString("fa-IR")}
              href="/admin/courses"
              tone="neutral"
            />
            <AdminKpiStat
              label="تیکت‌های باز"
              value={data.summary.openTickets.toLocaleString("fa-IR")}
              href="/admin/tickets"
              tone={data.summary.openTickets > 0 ? "warning" : "neutral"}
            />
            <AdminKpiStat
              label="در صف صدور لایسنس"
              value={data.summary.pendingProvisioning.toLocaleString("fa-IR")}
              hint="SpotPlayer pending/queued/in_progress/failed"
              href="/admin/spotplayer"
              tone={data.summary.pendingProvisioning > 0 ? "danger" : "neutral"}
            />
          </div>

          <div className="dxc-dash-split">
            {data.summary.revenueToman !== null ? <AdminSurface>
              <AdminSectionHeader
                eyebrow="روند"
                title="درآمد روزانه"
                description="مقادیر به هزارتومن گرد شده‌اند."
              />
              <LineChart
                chartId="revenue"
                title="درآمد روزانه (هزارتومن)"
                series={data.series.revenueByDay.map((point) => ({
                  ...point,
                  value: Math.round(point.value / 1000),
                }))}
                valueSuffix=" هزارتومن"
              />
            </AdminSurface> : null}
            <AdminSurface>
              <AdminSectionHeader
                eyebrow="فعالیت"
                title="آخرین اقدامات مدیران"
                actions={
                  <Link href="/admin/activity" className="admin-shell__muted-link">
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
                        {row.actor?.displayName || row.actor?.username || "سیستم"} ·{" "}
                        {formatDateFa(row.createdAt)} · {row.action}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </AdminSurface>
          </div>

          <div className="admin-charts-grid">
            <LineChart
              chartId="orders"
              title="سفارش‌های پرداخت‌شده روزانه"
              series={data.series.ordersByDay}
            />
            <LineChart
              chartId="users"
              title="ثبت‌نام کاربران روزانه"
              series={data.series.usersByDay}
            />
            <BarBreakdown
              title="سفارش‌ها بر اساس وضعیت"
              kind="orders"
              items={data.breakdowns.ordersByStatus}
            />
            <BarBreakdown
              title="دوره‌ها بر اساس انتشار"
              kind="courses"
              items={data.breakdowns.coursesByPublication}
            />
            <BarBreakdown
              title="تیکت‌ها بر اساس وضعیت"
              kind="tickets"
              items={data.breakdowns.ticketsByStatus}
            />
            <BarBreakdown
              title="لایسنس اسپات‌پلیر"
              kind="provisioning"
              items={data.breakdowns.provisioningByStatus}
            />
          </div>

          <div className="dxc-quick-links" aria-label="میانبرهای عملیاتی">
            <Link href="/admin/orders">سفارش‌ها</Link>
            <Link href="/admin/analytics/revenue">تحلیل درآمد</Link>
            <Link href="/admin/analytics/courses">عملکرد دوره‌ها</Link>
            <Link href="/admin/courses">دوره‌ها</Link>
            <Link href="/admin/tickets">تیکت‌ها</Link>
            <Link href="/admin/instructor-sessions">بازبینی جلسات</Link>
            <Link href="/admin/vod-ops">عملیات VOD</Link>
            <Link href="/admin/activity">گزارش فعالیت</Link>
          </div>
        </>
      )}
    </section>
    </AdminPageContainer>
  );
}
