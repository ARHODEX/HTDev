import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Notice } from "@zharfa/ui";
import {
  AdminWorkspaceTabs,
  CUSTOMER_WORKSPACE_TABS,
} from "../../../../components/admin/admin-workspace-tabs";
import { CustomerEditorForm } from "../../../../components/admin/customer-editor-form";
import {
  fetchAdminCustomer,
  formatDateFa,
  formatTomanFa,
} from "../../../../lib/admin";

type Params = Promise<{ id: string }>;

export default async function AdminCustomerDetailPage({
  params,
}: {
  params: Params;
}) {
  const { id } = await params;
  const user = await fetchAdminCustomer(id);
  if (!user) notFound();

  return (
    <section
      className="admin-page admin-course-editor-page admin-customer-page"
      aria-labelledby="admin-customer-heading"
    >
      <header className="admin-course-workspace__hero">
        <div className="admin-course-workspace__hero-copy">
          <p className="admin-page__eyebrow">
            <Link href="/admin/customers">مشتریان</Link> · پروفایل CRM
          </p>
          <h1 id="admin-customer-heading" className="admin-page__title">
            {user.displayName}
          </h1>
          <p className="admin-page__subtitle">
            @{user.username}
            {user.email ? ` · ${user.email}` : ""}
            {user.phone ? ` · ${user.phone}` : ""}
          </p>
          <div className="admin-course-workspace__meta" aria-label="وضعیت مشتری">
            <Badge status={user.role === "OWNER" ? "success" : "information"}>
              {user.role}
            </Badge>
            <span className="admin-course-workspace__chip">
              {user.emailVerified ? "ایمیل ✓" : "ایمیل —"}
            </span>
            <span className="admin-course-workspace__chip">
              {user.phoneVerified ? "موبایل ✓" : "موبایل —"}
            </span>
            {user.lastKnownIp ? (
              <code className="admin-course-workspace__slug" dir="ltr">
                IP {user.lastKnownIp}
              </code>
            ) : null}
            <span className="admin-course-workspace__chip">
              آخرین فعالیت:{" "}
              {user.lastActiveSessionAt
                ? formatDateFa(user.lastActiveSessionAt)
                : "—"}
            </span>
          </div>
        </div>
        <div className="admin-course-workspace__hero-actions">
          <Link href="/admin/customers" className="admin-course-workspace__ghost">
            بازگشت به فهرست
          </Link>
          <Link
            href={`/admin/tickets?q=${encodeURIComponent(user.username)}`}
            className="admin-course-workspace__ghost"
          >
            تیکت‌های پشتیبانی
          </Link>
          <Link href="/admin/orders" className="admin-range__submit">
            سفارش‌ها
          </Link>
        </div>
      </header>

      <AdminWorkspaceTabs
        tabs={CUSTOMER_WORKSPACE_TABS}
        ariaLabel="بخش‌های پروفایل مشتری"
        defaultTab="overview"
      >
        <article
          data-tab-panel="overview"
          className="admin-course-workspace__plate admin-panel"
          role="tabpanel"
        >
          <header className="admin-course-workspace__plate-head">
            <span className="admin-course-workspace__index" aria-hidden>
              ۰۱
            </span>
            <div>
              <h2>نمای کلی</h2>
              <p>آمار واقعی حساب، خرید و پشتیبانی.</p>
            </div>
          </header>

          <section className="admin-kpis" aria-label="خلاصه مشتری">
            <div className="admin-kpis__grid">
              <article className="admin-kpi" data-tone="sale">
                <p className="admin-kpi__label">خرید موفق</p>
                <p className="admin-kpi__value">
                  {user.summary.paidOrderCount.toLocaleString("fa-IR")}
                </p>
              </article>
              <article className="admin-kpi" data-tone="sale">
                <p className="admin-kpi__label">جمع پرداختی</p>
                <p className="admin-kpi__value">
                  {formatTomanFa(user.summary.totalSpendToman)}
                </p>
              </article>
              <article className="admin-kpi" data-tone="free">
                <p className="admin-kpi__label">ثبت‌نام دوره</p>
                <p className="admin-kpi__value">
                  {user.summary.enrollmentCount.toLocaleString("fa-IR")}
                </p>
              </article>
              <article className="admin-kpi" data-tone="pending">
                <p className="admin-kpi__label">تیکت</p>
                <p className="admin-kpi__value">
                  {user.summary.ticketCount.toLocaleString("fa-IR")}
                </p>
              </article>
              <article className="admin-kpi" data-tone="warning">
                <p className="admin-kpi__label">سفارش ناموفق</p>
                <p className="admin-kpi__value">
                  {(user.summary.failedOrderCount ?? 0).toLocaleString("fa-IR")}
                </p>
              </article>
              <article className="admin-kpi" data-tone="free">
                <p className="admin-kpi__label">کل سفارش</p>
                <p className="admin-kpi__value">
                  {user.summary.orderCount.toLocaleString("fa-IR")}
                </p>
              </article>
            </div>
          </section>

          <div className="admin-course-workspace__split" style={{ marginTop: 14 }}>
            <div className="admin-course-workspace__block">
              <p className="admin-course-workspace__block-label">حساب</p>
              <dl className="admin-dl">
                <div>
                  <dt>ثبت‌نام</dt>
                  <dd>{formatDateFa(user.createdAt)}</dd>
                </div>
                <div>
                  <dt>آخرین به‌روزرسانی</dt>
                  <dd>{formatDateFa(user.updatedAt)}</dd>
                </div>
                <div>
                  <dt>آخرین فعالیت</dt>
                  <dd>
                    {user.lastActiveSessionAt
                      ? formatDateFa(user.lastActiveSessionAt)
                      : "—"}
                  </dd>
                </div>
                <div>
                  <dt>آخرین IP</dt>
                  <dd>
                    <code dir="ltr">{user.lastKnownIp ?? "—"}</code>
                  </dd>
                </div>
              </dl>
            </div>
            <div className="admin-course-workspace__block">
              <p className="admin-course-workspace__block-label">وضعیت سفارش‌ها</p>
              {Object.keys(user.summary.orderStatusCounts ?? {}).length ===
              0 ? (
                <p className="admin-page__hint">سفارشی نیست.</p>
              ) : (
                <ul className="admin-realtime-notes">
                  {Object.entries(user.summary.orderStatusCounts).map(
                    ([status, count]) => (
                      <li key={status}>
                        {status}: {count.toLocaleString("fa-IR")}
                      </li>
                    ),
                  )}
                </ul>
              )}
              <p
                className="admin-course-workspace__block-label"
                style={{ marginTop: 14 }}
              >
                منبع جذب
              </p>
              {(user.acquisitionSources?.length ?? 0) === 0 ? (
                <p className="admin-page__hint">UTM ثبت نشده.</p>
              ) : (
                <ul className="admin-realtime-notes">
                  {user.acquisitionSources.map((src) => (
                    <li key={src}>
                      <code dir="ltr">{src}</code>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {user.unavailable.length > 0 ? (
            <Notice tone="information" title="هنوز اندازه‌گیری نمی‌شود">
              <ul>
                {user.unavailable.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </Notice>
          ) : null}
        </article>

        <article
          data-tab-panel="edit"
          className="admin-course-workspace__plate admin-panel"
          role="tabpanel"
        >
          <header className="admin-course-workspace__plate-head">
            <span className="admin-course-workspace__index" aria-hidden>
              ۰۲
            </span>
            <div>
              <h2>ویرایش مشتری</h2>
              <p>
                هویت، نقش، تأیید و شبکه‌های اجتماعی — با ثبت در گزارش فعالیت
                ادمین.
              </p>
            </div>
          </header>
          <CustomerEditorForm customer={user} />
        </article>

        <article
          data-tab-panel="orders"
          className="admin-course-workspace__plate admin-panel"
          role="tabpanel"
        >
          <header className="admin-course-workspace__plate-head">
            <span className="admin-course-workspace__index" aria-hidden>
              ۰۳
            </span>
            <div>
              <h2>سفارش‌ها</h2>
              <p>آخرین سفارش‌های این کاربر.</p>
            </div>
          </header>
          {user.orders.length === 0 ? (
            <p className="admin-page__hint">سفارشی نیست.</p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table admin-table--buyers">
                <thead>
                  <tr>
                    <th className="admin-table__col-time">تاریخ</th>
                    <th>دوره</th>
                    <th>وضعیت</th>
                    <th className="admin-table__col-amount">مبلغ</th>
                  </tr>
                </thead>
                <tbody>
                  {user.orders.map((o) => (
                    <tr key={o.id}>
                      <td className="admin-table__col-time">
                        {formatDateFa(o.createdAt)}
                      </td>
                      <td>
                        <Link
                          href={`/admin/orders/${o.id}`}
                          className="admin-table__primary"
                        >
                          {o.course.title}
                        </Link>
                        <div className="admin-table__muted" dir="ltr">
                          {o.course.slug}
                        </div>
                      </td>
                      <td>{o.status}</td>
                      <td className="admin-table__col-amount">
                        {formatTomanFa(o.amountToman)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>

        <article
          data-tab-panel="enrollments"
          className="admin-course-workspace__plate admin-panel"
          role="tabpanel"
        >
          <header className="admin-course-workspace__plate-head">
            <span className="admin-course-workspace__index" aria-hidden>
              ۰۴
            </span>
            <div>
              <h2>ثبت‌نام دوره‌ها</h2>
              <p>دسترسی‌های Enrollment — پیشرفت درس هنوز مدل ندارد.</p>
            </div>
          </header>
          {user.enrollments.length === 0 ? (
            <p className="admin-page__hint">ثبت‌نامی نیست.</p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>دوره</th>
                    <th>تاریخ</th>
                    <th>پیشرفت</th>
                  </tr>
                </thead>
                <tbody>
                  {user.enrollments.map((e) => (
                    <tr key={e.id}>
                      <td>
                        <Link
                          href={`/admin/courses/${e.course.id}`}
                          className="admin-table__primary"
                        >
                          {e.course.title}
                        </Link>
                      </td>
                      <td>{formatDateFa(e.createdAt)}</td>
                      <td className="admin-table__muted">ناموجود</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>

        <article
          data-tab-panel="entitlements"
          className="admin-course-workspace__plate admin-panel"
          role="tabpanel"
        >
          <header className="admin-course-workspace__plate-head">
            <span className="admin-course-workspace__index" aria-hidden>
              ۰۵
            </span>
            <div>
              <h2>دسترسی مؤثر دوره</h2>
              <p>
                بر اساس سیاست Wave A — Enrollment به‌تنهایی به معنی دسترسی نیست.
              </p>
            </div>
          </header>
          {(user.entitlements?.length ?? 0) === 0 ? (
            <p className="admin-page__hint">دسترسی ثبت‌شده‌ای نیست.</p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>دوره</th>
                    <th>دسترسی</th>
                    <th>دلیل</th>
                    <th>منبع ثبت‌نام</th>
                    <th>بازگشت / SpotPlayer</th>
                  </tr>
                </thead>
                <tbody>
                  {user.entitlements!.map((ent) => (
                    <tr key={ent.courseId}>
                      <td>
                        <Link
                          href={`/admin/courses/${ent.course.id}`}
                          className="admin-table__primary"
                        >
                          {ent.course.title}
                        </Link>
                      </td>
                      <td>
                        <Badge
                          status={ent.entitled ? "success" : "pending"}
                        >
                          {ent.entitled ? "فعال" : "بدون دسترسی"}
                        </Badge>
                      </td>
                      <td>
                        <code dir="ltr">{ent.reason}</code>
                      </td>
                      <td>
                        {ent.enrollment.accessSource}
                        {ent.enrollment.revokedAt ? " · لغو شده" : ""}
                      </td>
                      <td>
                        <div className="admin-table__muted">
                          {ent.administrativeRefund
                            ? "بازگشت ادمین/لغو ثبت‌نام"
                            : "بدون لغو ادمین"}
                          {" · "}
                          مالی تأییدشده:{" "}
                          {ent.financialRefundConfirmed ? "بله" : "خیر"}
                        </div>
                        {ent.spotPlayer ? (
                          <div className="admin-table__muted">
                            SpotPlayer {ent.spotPlayer.status}
                            {ent.spotPlayer.providerReconcileStatus
                              ? ` · reconcile: ${ent.spotPlayer.providerReconcileStatus}`
                              : ""}
                            {ent.spotPlayer.remoteRevokeClaimed
                              ? ""
                              : " · revoke ریموت ادعا نشده"}
                          </div>
                        ) : (
                          <div className="admin-table__muted">بدون لایسنس SP</div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>

        <article
          data-tab-panel="tickets"
          className="admin-course-workspace__plate admin-panel"
          role="tabpanel"
        >
          <header className="admin-course-workspace__plate-head">
            <span className="admin-course-workspace__index" aria-hidden>
              ۰۶
            </span>
            <div>
              <h2>تیکت‌ها</h2>
              <p>درخواست‌های پشتیبانی این کاربر.</p>
            </div>
          </header>
          {user.tickets.length === 0 ? (
            <p className="admin-page__hint">تیکتی نیست.</p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>موضوع</th>
                    <th>وضعیت</th>
                    <th>تاریخ</th>
                  </tr>
                </thead>
                <tbody>
                  {user.tickets.map((t) => (
                    <tr key={t.id}>
                      <td>
                        <Link
                          href={`/admin/tickets/${t.id}`}
                          className="admin-table__primary"
                        >
                          {t.subject}
                        </Link>
                      </td>
                      <td>{t.status}</td>
                      <td>{formatDateFa(t.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>

        <article
          data-tab-panel="activity"
          className="admin-course-workspace__plate admin-panel"
          role="tabpanel"
        >
          <header className="admin-course-workspace__plate-head">
            <span className="admin-course-workspace__index" aria-hidden>
              ۰۷
            </span>
            <div>
              <h2>فعالیت و نشست‌ها</h2>
              <p>مسیرها، IP و بازدیدهای first-party وقتی کاربر وارد شده باشد.</p>
            </div>
          </header>

          <div className="admin-course-workspace__block">
            <p className="admin-course-workspace__block-label">نشست‌های اخیر</p>
            {(user.sessions?.length ?? 0) === 0 ? (
              <p className="admin-page__hint">نشست analytics ثبت نشده.</p>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table admin-table--buyers">
                  <thead>
                    <tr>
                      <th className="admin-table__col-time">آخرین دیده‌شدن</th>
                      <th>IP</th>
                      <th>مسیر</th>
                      <th>دستگاه</th>
                    </tr>
                  </thead>
                  <tbody>
                    {user.sessions.map((s) => (
                      <tr key={s.id}>
                        <td className="admin-table__col-time">
                          {formatDateFa(s.lastSeenAt)}
                        </td>
                        <td>
                          <code dir="ltr">{s.ipAddress ?? "—"}</code>
                        </td>
                        <td>
                          <code dir="ltr">{s.lastPath ?? "—"}</code>
                        </td>
                        <td>{s.deviceCategory ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div
            className="admin-course-workspace__block"
            style={{ marginTop: 12 }}
          >
            <p className="admin-course-workspace__block-label">بازدید صفحات</p>
            {(user.activity?.length ?? 0) === 0 ? (
              <p className="admin-page__hint">
                هنوز page_viewای با هویت این کاربر ثبت نشده.
              </p>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table admin-table--buyers">
                  <thead>
                    <tr>
                      <th className="admin-table__col-time">زمان</th>
                      <th>IP</th>
                      <th>صفحه</th>
                      <th>دستگاه</th>
                    </tr>
                  </thead>
                  <tbody>
                    {user.activity.map((row) => (
                      <tr key={row.id}>
                        <td className="admin-table__col-time">
                          {formatDateFa(row.occurredAt)}
                        </td>
                        <td>
                          <code dir="ltr">{row.ipAddress ?? "—"}</code>
                        </td>
                        <td>
                          <code dir="ltr">{row.pagePath ?? "—"}</code>
                        </td>
                        <td>{row.deviceCategory ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </article>
      </AdminWorkspaceTabs>
    </section>
  );
}
