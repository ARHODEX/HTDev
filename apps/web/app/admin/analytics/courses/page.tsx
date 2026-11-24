import { requireAdminPage } from "../../../../components/admin/require-owner";
import Link from "next/link";
import { Badge, Notice } from "@zharfa/ui";
import {
  AdminWorkspaceTabs,
  COURSE_PERFORMANCE_TABS,
} from "../../../../components/admin/admin-workspace-tabs";
import { CoursePerformanceExport } from "../../../../components/admin/course-performance-export";
import {
  AdminPageHeader,
  AdminPageContainer,
} from "../../../../components/admin/control/primitives";
import {
  fetchAdminCoursePerformance,
  formatDateFa,
  formatTomanFa,
} from "../../../../lib/admin";
import { publicationStatusLabel } from "../../../../lib/status-labels";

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

export default async function AdminCoursePerformancePage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  await requireAdminPage("/admin/analytics/courses");
  const params = await searchParams;
  const fallback = defaultRange();
  const from = params.from || fallback.from;
  const to = params.to || fallback.to;
  const report = await fetchAdminCoursePerformance({ from, to });

  const topCourse = report?.items.find((row) => row.paidOrders > 0) ?? null;

  return (
    <AdminPageContainer>
      <section
      className="admin-page admin-course-editor-page admin-course-performance"
      aria-labelledby="course-performance-heading"
    >
      <AdminPageHeader
        eyebrow="تحلیل‌ها · عملکرد دوره‌ها · Wave 8"
        title="عملکرد دوره‌ها"
        description="سفارش‌های پرداخت‌شده و entitlement معتبر (Wave A). تعداد ردیف Enrollment به‌تنهایی دسترسی پولی فعلی نیست. نرخ اتمام ادعا نمی‌شود."
        actions={
          <Link href="/admin/analytics/revenue" className="dxc-row-actions__btn">
            درآمد
          </Link>
        }
        meta={
          <div
            className="admin-course-workspace__meta"
            aria-label="خلاصه بازه"
          >
            <span className="admin-course-workspace__chip">
              {formatDateFa(from)} تا {formatDateFa(to)}
            </span>
            {report ? (
              <>
                <Badge status="success">
                  {formatTomanFa(report.summary.revenueToman)}
                </Badge>
                <span className="admin-course-workspace__chip">
                  {report.summary.paidOrders.toLocaleString("fa-IR")} سفارش
                  پرداخت‌شده
                </span>
                <span className="admin-course-workspace__chip">
                  {report.summary.uniqueBuyers.toLocaleString("fa-IR")} خریدار
                  یکتا
                </span>
              </>
            ) : null}
            {topCourse ? (
              <span className="admin-course-workspace__chip">
                برتر: {topCourse.title}
              </span>
            ) : null}
          </div>
        }
      />
      <div className="admin-course-workspace__hero-actions" style={{ marginBottom: "1rem" }}>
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
        {report ? <CoursePerformanceExport report={report} /> : null}
      </div>

      {!report ? (
        <Notice tone="error" title="بارگذاری ناموفق">
          گزارش عملکرد دوره‌ها دریافت نشد. نشست ادمین یا API را بررسی کنید.
        </Notice>
      ) : (
        <AdminWorkspaceTabs
          tabs={COURSE_PERFORMANCE_TABS}
          ariaLabel="بخش‌های عملکرد دوره‌ها"
          defaultTab="summary"
        >
          <article
            data-tab-panel="summary"
            className="admin-course-workspace__plate admin-panel"
            role="tabpanel"
          >
            <header className="admin-course-workspace__plate-head">
              <span className="admin-course-workspace__index" aria-hidden>
                ۰۱
              </span>
              <div>
                <h2>خلاصه بازه</h2>
                <p>اعداد واقعی از سفارش پرداخت‌شده و ثبت‌نام.</p>
              </div>
            </header>
            <section className="admin-kpis" aria-label="شاخص‌های عملکرد">
              <div className="admin-kpis__grid">
                <article className="admin-kpi" data-tone="sale">
                  <p className="admin-kpi__label">درآمد پرداخت‌شده</p>
                  <p className="admin-kpi__value">
                    {formatTomanFa(report.summary.revenueToman)}
                  </p>
                </article>
                <article className="admin-kpi" data-tone="free">
                  <p className="admin-kpi__label">سفارش پرداخت‌شده</p>
                  <p className="admin-kpi__value">
                    {report.summary.paidOrders.toLocaleString("fa-IR")}
                  </p>
                </article>
                <article className="admin-kpi" data-tone="success">
                  <p className="admin-kpi__label">خریدار یکتا</p>
                  <p className="admin-kpi__value">
                    {report.summary.uniqueBuyers.toLocaleString("fa-IR")}
                  </p>
                </article>
                <article className="admin-kpi" data-tone="warning">
                  <p className="admin-kpi__label">ثبت‌نام</p>
                  <p className="admin-kpi__value">
                    {report.summary.enrollments.toLocaleString("fa-IR")}
                  </p>
                </article>
              </div>
            </section>
            <p className="admin-page__hint">
              آمار کل در <Link href="/admin">داشبورد</Link> ·{" "}
              <Link href="/admin/orders">سفارش‌ها</Link> ·{" "}
              <Link href="/admin/analytics/revenue">تحلیل درآمد</Link>
            </p>
          </article>

          <article
            data-tab-panel="courses"
            className="admin-course-workspace__plate admin-panel"
            role="tabpanel"
          >
            <header className="admin-course-workspace__plate-head">
              <span className="admin-course-workspace__index" aria-hidden>
                ۰۲
              </span>
              <div>
                <h2>عملکرد به تفکیک دوره</h2>
                <p>
                  {report.summary.courseCount.toLocaleString("fa-IR")} دوره در
                  کاتالوگ — مرتب‌شده بر اساس درآمد.
                </p>
              </div>
            </header>

            {report.items.length === 0 ? (
              <Notice tone="information" title="دوره‌ای ثبت نشده است">
                در کاتالوگ دوره‌ای برای گزارش وجود ندارد.
              </Notice>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>دوره</th>
                      <th>وضعیت انتشار</th>
                      <th>سفارش پرداخت‌شده</th>
                      <th>خریدار یکتا</th>
                      <th>درآمد پرداخت‌شده</th>
                      <th>ثبت‌نام</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.items.map((course) => (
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
                        <td>
                          {publicationStatusLabel(course.publicationStatus)}
                        </td>
                        <td>{course.paidOrders.toLocaleString("fa-IR")}</td>
                        <td>{course.uniqueBuyers.toLocaleString("fa-IR")}</td>
                        <td>{formatTomanFa(course.revenueToman)}</td>
                        <td>{course.enrollments.toLocaleString("fa-IR")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </article>

          <article
            data-tab-panel="buyers"
            className="admin-course-workspace__plate admin-panel"
            role="tabpanel"
          >
            <header className="admin-course-workspace__plate-head">
              <span className="admin-course-workspace__index" aria-hidden>
                ۰۳
              </span>
              <div>
                <h2>خریداران اخیر</h2>
                <p>
                  آخرین سفارش‌های پرداخت‌شده در بازه با نام خریدار — نه آمار
                  تقریبی.
                </p>
              </div>
            </header>

            {(report.recentPurchases?.length ?? 0) === 0 ? (
              <Notice tone="information" title="خالی">
                در این بازه سفارش پرداخت‌شده‌ای نیست.
              </Notice>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table admin-table--buyers">
                  <thead>
                    <tr>
                      <th className="admin-table__col-time">زمان</th>
                      <th>خریدار</th>
                      <th>دوره</th>
                      <th className="admin-table__col-amount">مبلغ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.recentPurchases.map((row) => (
                      <tr key={row.orderId}>
                        <td className="admin-table__col-time">
                          {formatDateFa(row.paidAt)}
                        </td>
                        <td>
                          <Link
                            href={`/admin/customers/${row.userId}`}
                            className="admin-table__primary"
                          >
                            {row.userLabel}
                          </Link>
                          {row.username ? (
                            <div className="admin-table__muted" dir="ltr">
                              @{row.username}
                            </div>
                          ) : null}
                        </td>
                        <td>
                          <Link
                            href={`/admin/courses/${row.courseId}`}
                            className="admin-table__primary"
                          >
                            {row.courseTitle}
                          </Link>
                          <div className="admin-table__muted" dir="ltr">
                            {row.courseSlug}
                          </div>
                        </td>
                        <td className="admin-table__col-amount">
                          {formatTomanFa(row.amountToman)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </article>

          <article
            data-tab-panel="limits"
            className="admin-course-workspace__plate admin-panel"
            role="tabpanel"
          >
            <header className="admin-course-workspace__plate-head">
              <span className="admin-course-workspace__index" aria-hidden>
                ۰۴
              </span>
              <div>
                <h2>منبع و محدودیت داده</h2>
                <p>چه چیزی واقعاً اندازه‌گیری می‌شود.</p>
              </div>
            </header>
            <Notice tone="information" title="منبع حقیقت">
              <ul>
                <li>
                  فروش فقط از سفارش‌هایی با وضعیت فعلی «پرداخت‌شده»؛ بازپرداخت در
                  این ارقام نیست.
                </li>
                <li>ثبت‌نام از رکوردهای Enrollment در همان بازه است.</li>
                <li>
                  بازدید دوره، نرخ تبدیل، شروع/پایان دوره و پیشرفت درس هنوز مدل
                  ندارد و اینجا نمایش داده نمی‌شود.
                </li>
              </ul>
            </Notice>
          </article>
        </AdminWorkspaceTabs>
      )}
    </section>
    </AdminPageContainer>
  );
}
