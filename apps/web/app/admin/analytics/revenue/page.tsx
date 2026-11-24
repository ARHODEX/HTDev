import { requireAdminPage } from "../../../../components/admin/require-owner";
import Link from "next/link";
import { Notice } from "@zharfa/ui";
import { LineChart } from "../../../../components/admin/charts";
import {
  AdminChartContainer,
  AdminErrorState,
  AdminMetricCard,
  AdminPageHeader,
  AdminSurface,
  AdminPageContainer,
} from "../../../../components/admin/control/primitives";
import {
  fetchAdminRevenueAnalytics,
  formatDateFa,
  formatTomanFa,
} from "../../../../lib/admin";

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

export default async function AdminRevenueAnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  await requireAdminPage("/admin/analytics/revenue");
  const params = await searchParams;
  const fallback = defaultRange();
  const from = params.from || fallback.from;
  const to = params.to || fallback.to;
  const report = await fetchAdminRevenueAnalytics({ from, to });

  return (
    <AdminPageContainer>
      <section className="admin-page" aria-labelledby="revenue-analytics-heading">
      <AdminPageHeader
        eyebrow="تحلیل‌ها"
        title="درآمد"
        description={`بازه ${formatDateFa(from)} تا ${formatDateFa(to)}. ارزش‌ها از وضعیت سفارش‌اند — تسویه بانکی یا سود خالص اختراع نمی‌شود.`}
        actions={
          <>
            <Link href="/admin/analytics/courses" className="dxc-row-actions__btn">
              عملکرد دوره‌ها
            </Link>
            <Link href="/admin/orders" className="dxc-row-actions__btn">
              سفارش‌ها
            </Link>
          </>
        }
      />

      <AdminSurface className="dxc-orders-panel">
        <form className="admin-range" method="get">
          <p className="admin-range__legend">بازهٔ گزارش (UTC روی paidAt)</p>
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
      </AdminSurface>

      {!report ? (
        <AdminErrorState
          title="بارگذاری ناموفق"
          description="گزارش درآمد دریافت نشد. نشست ادمین یا API را بررسی کنید."
        />
      ) : (
        <>
          <div className="dxc-banner" role="note">
            <strong>روش محاسبه (honest finance)</strong>
            {report.methodology ? (
              <>
                {" "}
                بازه UTC روی <code dir="ltr">{report.methodology.dateField}</code>.
                ارزش PAID: {report.methodology.paidOrderValue}. بازپرداخت اداری:{" "}
                {report.methodology.markedAdminRefundValue}. خالص حسابداری:{" "}
                {report.methodology.netOrderValue}. نقد تسویه‌شده درگاه:{" "}
                {report.methodology.gatewaySettledCash}.
              </>
            ) : (
              <>
                {" "}
                مبلغ بازپرداخت فقط ارزش سفارش‌های با وضعیت «بازپرداخت‌شده» است؛
                تأیید تراکنش بانکی نیست.
              </>
            )}
          </div>

          <div className="dxc-kpi-grid" aria-label="شاخص‌های درآمد">
            <AdminMetricCard
              label="ارزش سفارش‌های وصول‌شده"
              value={formatTomanFa(report.summary.orderValueToman)}
              tone="cobalt"
              icon="﷼"
            />
            <AdminMetricCard
              label="بازپرداخت اداری علامت‌خورده"
              value={formatTomanFa(report.summary.markedRefundOrderValueToman)}
              tone="warning"
              icon="رد"
            />
            <AdminMetricCard
              label="ارزش وضعیت پرداخت‌شده"
              value={formatTomanFa(report.summary.paidOrderValueToman)}
              tone="success"
              icon="پرد"
            />
            <AdminMetricCard
              label="میانگین سفارش وصول‌شده"
              value={formatTomanFa(report.summary.averageOrderValueToman)}
              tone="cyan"
              hint={`${report.summary.paidOrders.toLocaleString("fa-IR")} سفارش · خالص ${formatTomanFa(report.summary.netOrderValueToman)}`}
              icon="میان"
            />
          </div>

          <div className="admin-charts-grid">
            <AdminChartContainer title="روند پرداخت‌شده (هزارتومن)">
              <LineChart
                chartId="revenue-net-paid"
                title="مبلغ سفارش‌های با وضعیت پرداخت‌شده (هزارتومن)"
                series={report.daily.map((point) => ({
                  date: point.date,
                  value: Math.round(point.paidOrderValueToman / 1000),
                }))}
                valueSuffix=" هزارتومن"
              />
            </AdminChartContainer>
            <AdminChartContainer title="روند بازپرداخت علامت‌خورده (هزارتومن)">
              <LineChart
                chartId="revenue-marked-refunds"
                title="ارزش سفارش‌های علامت‌خوردهٔ بازپرداخت (هزارتومن)"
                series={report.daily.map((point) => ({
                  date: point.date,
                  value: Math.round(point.markedRefundOrderValueToman / 1000),
                }))}
                valueSuffix=" هزارتومن"
              />
            </AdminChartContainer>
          </div>

          {report.courses.length === 0 ? (
            <Notice tone="information" title="سفارشی در این بازه ثبت نشده است">
              در بازهٔ انتخابی پرداختی ثبت نشده است.
            </Notice>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>دوره</th>
                    <th>سفارش‌های پرداخت‌شده</th>
                    <th>سفارش‌های علامت‌خوردهٔ بازپرداخت</th>
                    <th>ارزش وصول‌شده</th>
                    <th>ارزش علامت‌خوردهٔ بازپرداخت</th>
                    <th>خالص بر اساس وضعیت</th>
                  </tr>
                </thead>
                <tbody>
                  {report.courses.map((course) => (
                    <tr key={course.courseId}>
                      <td>
                        <Link
                          href={`/admin/courses/${course.courseId}`}
                          className="admin-table__primary"
                        >
                          {course.title}
                        </Link>
                        <div className="admin-table__muted" dir="ltr">
                          {course.slug}
                        </div>
                      </td>
                      <td>{course.paidOrders.toLocaleString("fa-IR")}</td>
                      <td>
                        {course.ordersMarkedRefunded.toLocaleString("fa-IR")}
                      </td>
                      <td>{formatTomanFa(course.orderValueToman)}</td>
                      <td>
                        {formatTomanFa(course.markedRefundOrderValueToman)}
                      </td>
                      <td>{formatTomanFa(course.paidOrderValueToman)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <p className="admin-page__hint">
            برای ریز فروش و ثبت‌نام هر دوره به{" "}
            <Link href="/admin/analytics/courses">عملکرد دوره‌ها</Link> ·{" "}
            <Link href="/admin/orders">فهرست سفارش‌ها</Link>
          </p>
        </>
      )}
    </section>
    </AdminPageContainer>
  );
}
