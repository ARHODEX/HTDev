import { requireAdminPage } from "../../../../components/admin/require-owner";
import Link from "next/link";
import { Notice } from "@zharfa/ui";
import {
  AdminWorkspaceTabs,
  TRAFFIC_WORKSPACE_TABS,
} from "../../../../components/admin/admin-workspace-tabs";
import {
  AdminKpiStat,
  AdminPageHeader,
  AdminSurface,
  AdminPageContainer,
} from "../../../../components/admin/control/primitives";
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
  await requireAdminPage("/admin/analytics/traffic");
  const sp = await searchParams;
  const fallback = defaultRange();
  const from = sp.from || fallback.from;
  const to = sp.to || fallback.to;
  const data = await fetchAdminTraffic({ from, to });

  return (
    <AdminPageContainer>
      <section
      className="admin-page admin-course-editor-page"
      aria-labelledby="admin-traffic-heading"
    >
      <AdminPageHeader
        eyebrow="تحلیل‌ها · ترافیک · Wave 8"
        title="ترافیک سایت"
        description="رویدادهای first-party (page_view). با GA4 مخلوط نمی‌شود. دستگاه/منبع فقط وقتی فیلد ثبت شده باشد."
        actions={
          <Link href="/admin/analytics/realtime" className="dxc-row-actions__btn">
            لحظه‌ای
          </Link>
        }
      />
      <AdminSurface className="dxc-orders-panel">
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
      </AdminSurface>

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

            <div className="dxc-kpi-grid" aria-label="خلاصه ترافیک">
              <AdminKpiStat
                label="بازدید صفحه"
                value={data.summary.pageViews.toLocaleString("fa-IR")}
                tone="cobalt"
              />
              <AdminKpiStat
                label="نشست"
                value={data.summary.sessions.toLocaleString("fa-IR")}
                tone="cyan"
              />
              <AdminKpiStat
                label="بازدیدکننده تقریبی"
                value={data.summary.uniqueVisitorsApprox.toLocaleString("fa-IR")}
                tone="success"
                hint="distinct anonymousId — نه MAU"
              />
            </div>

            {(data.deviceBreakdown?.length || data.sourceBreakdown?.length) ? (
              <div className="dxc-kpi-grid" style={{ marginTop: "1rem" }}>
                {(data.deviceBreakdown ?? []).map((row) => (
                  <AdminKpiStat
                    key={`d-${row.device}`}
                    label={`دستگاه · ${row.device}`}
                    value={row.sessions.toLocaleString("fa-IR")}
                    hint="نشست با deviceCategory ثبت‌شده"
                    tone="neutral"
                  />
                ))}
                {(data.sourceBreakdown ?? []).map((row) => (
                  <AdminKpiStat
                    key={`s-${row.source}`}
                    label={`منبع · ${row.source}`}
                    value={row.sessions.toLocaleString("fa-IR")}
                    hint="utmSource first-party"
                    tone="neutral"
                  />
                ))}
              </div>
            ) : null}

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
    </AdminPageContainer>
  );
}
