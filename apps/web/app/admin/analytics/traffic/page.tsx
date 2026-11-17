import Link from "next/link";
import { Notice } from "@zharfa/ui";
import {
  AdminWorkspaceTabs,
  TRAFFIC_WORKSPACE_TABS,
} from "../../../../components/admin/admin-workspace-tabs";
import {
  fetchAdminTraffic,
  formatDateFa,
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

export default async function AdminTrafficPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const sp = await searchParams;
  const fallback = defaultRange();
  const from = sp.from || fallback.from;
  const to = sp.to || fallback.to;
  const data = await fetchAdminTraffic({ from, to });

  return (
    <section
      className="admin-page admin-course-editor-page"
      aria-labelledby="admin-traffic-heading"
    >
      <header className="admin-course-workspace__hero">
        <div className="admin-course-workspace__hero-copy">
          <p className="admin-page__eyebrow">تحلیل‌ها · ترافیک</p>
          <h1 id="admin-traffic-heading" className="admin-page__title">
            ترافیک سایت
          </h1>
          <p className="admin-page__subtitle">
            لاگ بازدید first-party با هویت کاربر و IP — مخصوص مالک پنل، نه GA4.
          </p>
        </div>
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
      </header>

      {!data ? (
        <Notice tone="error" title="خطا">
          دریافت ترافیک ممکن نشد. نشست ادمین یا migration آنالیتیکس را بررسی
          کنید.
        </Notice>
      ) : (
        <AdminWorkspaceTabs
          tabs={TRAFFIC_WORKSPACE_TABS}
          ariaLabel="بخش‌های ترافیک"
          defaultTab="log"
        >
          <article
            data-tab-panel="log"
            className="admin-course-workspace__plate admin-panel"
            role="tabpanel"
          >
            <header className="admin-course-workspace__plate-head">
              <span className="admin-course-workspace__index" aria-hidden>
                ۰۱
              </span>
              <div>
                <h2>لاگ بازدید</h2>
                <p>
                  آخرین{" "}
                  {(data.activity?.length ?? 0).toLocaleString("fa-IR")} رویداد
                  صفحه در بازه — با نام کاربر، IP و مسیر.
                </p>
              </div>
            </header>

            {!data.activity?.length ? (
              <Notice tone="information" title="خالی">
                هنوز بازدید صفحه‌ای در این بازه ثبت نشده. پس از باز شدن صفحات
                عمومی سایت، ردیف‌ها اینجا می‌آیند.
              </Notice>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>زمان</th>
                      <th>کاربر</th>
                      <th>IP</th>
                      <th>صفحه</th>
                      <th>دستگاه</th>
                      <th>منبع</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.activity.map((row) => (
                      <tr key={row.id}>
                        <td>{formatDateFa(row.occurredAt)}</td>
                        <td>
                          {row.userId ? (
                            <Link
                              href={`/admin/customers/${row.userId}`}
                              className="admin-table__primary"
                            >
                              {row.userLabel}
                            </Link>
                          ) : (
                            <span>{row.userLabel}</span>
                          )}
                          <div className="admin-table__muted" dir="ltr">
                            {row.username
                              ? `@${row.username}`
                              : row.anonymousId}
                          </div>
                        </td>
                        <td>
                          <code dir="ltr">{row.ipAddress ?? "—"}</code>
                        </td>
                        <td>
                          <code dir="ltr">{row.pagePath ?? "—"}</code>
                        </td>
                        <td>{row.deviceCategory ?? "—"}</td>
                        <td>
                          <span>{row.source ?? "—"}</span>
                          {row.referrer ? (
                            <div className="admin-table__muted" dir="ltr">
                              {row.referrer}
                            </div>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </article>

          <article
            data-tab-panel="summary"
            className="admin-course-workspace__plate admin-panel"
            role="tabpanel"
          >
            <header className="admin-course-workspace__plate-head">
              <span className="admin-course-workspace__index" aria-hidden>
                ۰۲
              </span>
              <div>
                <h2>خلاصه بازه</h2>
                <p>
                  جمع‌بندی page_view و landing از {formatDateFa(from)} تا{" "}
                  {formatDateFa(to)}.
                </p>
              </div>
            </header>

            <section className="admin-kpis" aria-label="خلاصه ترافیک">
              <div className="admin-kpis__grid">
                <article className="admin-kpi" data-tone="sale">
                  <p className="admin-kpi__label">بازدید صفحه</p>
                  <p className="admin-kpi__value">
                    {data.summary.pageViews.toLocaleString("fa-IR")}
                  </p>
                </article>
                <article className="admin-kpi" data-tone="free">
                  <p className="admin-kpi__label">نشست</p>
                  <p className="admin-kpi__value">
                    {data.summary.sessions.toLocaleString("fa-IR")}
                  </p>
                </article>
                <article className="admin-kpi" data-tone="success">
                  <p className="admin-kpi__label">بازدیدکننده تقریبی</p>
                  <p className="admin-kpi__value">
                    {data.summary.uniqueVisitorsApprox.toLocaleString("fa-IR")}
                  </p>
                </article>
              </div>
            </section>

            <Notice tone="information" title="محدودیت‌ها">
              <ul>
                {data.limitations.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </Notice>
          </article>

          <article
            data-tab-panel="pages"
            className="admin-course-workspace__plate admin-panel"
            role="tabpanel"
          >
            <header className="admin-course-workspace__plate-head">
              <span className="admin-course-workspace__index" aria-hidden>
                ۰۳
              </span>
              <div>
                <h2>صفحات پربازدید</h2>
                <p>تجمیع مسیرها در همین بازه.</p>
              </div>
            </header>

            {data.topPages.length === 0 ? (
              <p className="admin-page__hint">هنوز بازدید صفحه‌ای ثبت نشده.</p>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>مسیر</th>
                      <th>بازدید</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.topPages.map((row) => (
                      <tr key={row.path ?? "none"}>
                        <td>
                          <code dir="ltr">{row.path}</code>
                        </td>
                        <td>{row.views.toLocaleString("fa-IR")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </article>
        </AdminWorkspaceTabs>
      )}
    </section>
  );
}
