import Link from "next/link";
import { Badge, Notice } from "@zharfa/ui";
import {
  AdminWorkspaceTabs,
} from "../../../../components/admin/admin-workspace-tabs";
import { RealtimeRefresh } from "../../../../components/admin/realtime-refresh";
import { fetchAdminRealtime, formatDateFa } from "../../../../lib/admin";

export const dynamic = "force-dynamic";

const REALTIME_TABS = [
  { id: "live", label: "آنلاین الان" },
  { id: "about", label: "تعریف" },
] as const;

export default async function AdminRealtimePage() {
  const data = await fetchAdminRealtime();

  return (
    <section
      className="admin-page admin-course-editor-page admin-realtime-page"
      aria-labelledby="admin-realtime-heading"
    >
      <header className="admin-course-workspace__hero">
        <div className="admin-course-workspace__hero-copy">
          <p className="admin-page__eyebrow">تحلیل‌ها · لحظه‌ای</p>
          <h1 id="admin-realtime-heading" className="admin-page__title">
            فعالیت لحظه‌ای
          </h1>
          <p className="admin-page__subtitle">
            بازدیدکنندگان آنلاین با نام کاربر، IP و مسیر فعلی — دادهٔ
            first-party.
          </p>
          {data ? (
            <div
              className="admin-course-workspace__meta"
              aria-label="وضعیت لحظه‌ای"
            >
              <Badge status="success">
                {data.activeSessions.toLocaleString("fa-IR")} نشست آنلاین
              </Badge>
              <span className="admin-course-workspace__chip">
                پنجره {(data.onlineWindowSeconds / 60).toLocaleString("fa-IR")}{" "}
                دقیقه
              </span>
              <Link
                href="/admin/analytics/traffic"
                className="admin-course-workspace__chip"
              >
                لاگ ترافیک ←
              </Link>
            </div>
          ) : null}
        </div>
        <RealtimeRefresh />
      </header>

      {!data ? (
        <Notice tone="error" title="خطا">
          دریافت نشست‌های فعال ممکن نشد. API یا migration آنالیتیکس را بررسی
          کنید.
        </Notice>
      ) : (
        <AdminWorkspaceTabs
          tabs={REALTIME_TABS}
          ariaLabel="بخش‌های فعالیت لحظه‌ای"
          defaultTab="live"
        >
          <article
            data-tab-panel="live"
            className="admin-course-workspace__plate admin-panel"
            role="tabpanel"
          >
            <header className="admin-course-workspace__plate-head">
              <span className="admin-course-workspace__index" aria-hidden>
                ۰۱
              </span>
              <div>
                <h2>نشست‌های آنلاین</h2>
                <p>
                  هر ردیف یک نشست فعال است؛ کاربر واردشده به پروفایل مشتری لینک
                  دارد.
                </p>
              </div>
            </header>

            {data.items.length === 0 ? (
              <Notice tone="information" title="خالی">
                الان کسی آنلاین نیست. با باز شدن صفحات عمومی سایت اینجا پر
                می‌شود.
              </Notice>
            ) : (
              <ul className="admin-realtime-cards">
                {data.items.map((row) => (
                  <li key={row.sessionId} className="admin-realtime-card">
                    <div className="admin-realtime-card__head">
                      <div>
                        {row.userId ? (
                          <Link
                            href={`/admin/customers/${row.userId}`}
                            className="admin-table__primary"
                          >
                            {row.userLabel}
                          </Link>
                        ) : (
                          <strong>{row.userLabel}</strong>
                        )}
                        <p className="admin-table__muted" dir="ltr">
                          {row.username
                            ? `@${row.username}`
                            : row.anonymousId}
                        </p>
                      </div>
                      <Badge
                        status={row.authenticated ? "success" : "information"}
                      >
                        {row.authenticated ? "واردشده" : "ناشناس"}
                      </Badge>
                    </div>

                    <dl className="admin-realtime-card__facts">
                      <div>
                        <dt>IP</dt>
                        <dd>
                          <code dir="ltr">{row.ipAddress ?? "—"}</code>
                        </dd>
                      </div>
                      <div>
                        <dt>مسیر فعلی</dt>
                        <dd>
                          <code dir="ltr">{row.currentPath ?? "—"}</code>
                        </dd>
                      </div>
                      <div>
                        <dt>ورود</dt>
                        <dd>
                          <code dir="ltr">{row.firstPath ?? "—"}</code>
                        </dd>
                      </div>
                      <div>
                        <dt>دستگاه</dt>
                        <dd>{row.deviceCategory ?? "—"}</dd>
                      </div>
                      <div>
                        <dt>منبع</dt>
                        <dd>{row.source ?? "—"}</dd>
                      </div>
                      <div>
                        <dt>آخرین فعالیت</dt>
                        <dd>{formatDateFa(row.lastSeenAt)}</dd>
                      </div>
                    </dl>

                    {row.referrer ? (
                      <p className="admin-realtime-card__ref" dir="ltr">
                        referrer: {row.referrer}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </article>

          <article
            data-tab-panel="about"
            className="admin-course-workspace__plate admin-panel"
            role="tabpanel"
          >
            <header className="admin-course-workspace__plate-head">
              <span className="admin-course-workspace__index" aria-hidden>
                ۰۲
              </span>
              <div>
                <h2>تعریف آنلاین</h2>
                <p>معیار شمارش و محدودیت‌های داده.</p>
              </div>
            </header>
            <Notice tone="information" title="معیار">
              {data.definition}
            </Notice>
            <ul className="admin-realtime-notes">
              <li>
                نام کاربر فقط وقتی نشست به حساب واردشده وصل باشد نمایش داده
                می‌شود.
              </li>
              <li>
                IP آخرین آدرس دیده‌شده روی همان نشست است و فقط در پنل مالک دیده
                می‌شود.
              </li>
              <li>
                جزئیات تاریخی در{" "}
                <Link href="/admin/analytics/traffic">لاگ ترافیک</Link> است.
              </li>
            </ul>
          </article>
        </AdminWorkspaceTabs>
      )}
    </section>
  );
}
