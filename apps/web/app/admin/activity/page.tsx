import { Notice } from "@zharfa/ui";
import Link from "next/link";
import { fetchAdminActivity, formatDateFa, fetchOperationalDiagnostics } from "../../../lib/admin";

export default async function AdminActivityPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const sp = await searchParams;
  const [data, diagnostics] = await Promise.all([fetchAdminActivity(sp.q), fetchOperationalDiagnostics()]);

  return (
    <section className="admin-page" aria-labelledby="admin-activity-heading">
      <header className="admin-page__header">
        <div>
          <p className="admin-page__eyebrow">امنیت</p>
          <h1 id="admin-activity-heading" className="admin-page__title">
            گزارش فعالیت
          </h1>
          <p className="admin-page__subtitle">
            فعالیت‌های مدیریتی و خطاهای برنامه؛ با شناسه پیگیری جستجو کنید.
          </p>
        </div>
        <form className="admin-search" method="get">
          <input
            type="search"
            name="q"
            aria-label="جستجوی فعالیت یا شناسه پیگیری"
            placeholder="شناسه پیگیری یا خلاصه رویداد"
            defaultValue={sp.q ?? ""}
          />
          <button type="submit">جستجو</button>
        </form>
      </header>

      {!diagnostics ? <Notice tone="warning" title="وضعیت ثبت خطا در دسترس نیست">کامل بودن گزارش قابل تأیید نیست.</Notice> : <Notice tone="information" title="پوشش گزارش محدود است">
        این گزارش شامل رویدادهای ثبت‌شده است؛ نبودن رویداد به‌معنای نبودن خطا نیست. شمارنده‌ها مربوط به همین فرایند API هستند و پس از راه‌اندازی مجدد از نو شروع می‌شوند.
        {diagnostics.telemetry.persistenceFailures > 0 ? ` ثبت ${diagnostics.telemetry.persistenceFailures.toLocaleString("fa-IR")} رویداد ناموفق بوده است؛ لاگ فرایند را با شناسه پیگیری بررسی کنید.` : ""}
        {!diagnostics.trustedEdgeConfigured ? " هویت پراکسی تنظیم نشده است؛ محدودیت درخواست بر اساس اتصال داخلی اعمال می‌شود." : ""}
      </Notice>}
      {diagnostics?.payments ? <details>
        <summary>بررسی سفارش‌های پرداخت و فعال‌سازی (حداکثر {diagnostics.payments.limit} سفارش)</summary>
        <p>این فهرست فقط برای بررسی است؛ نتیجه نامشخص، مجوز پرداخت دوباره یا صدور مجدد دسترسی نیست.</p>
        <ul>{diagnostics.payments.rows.map(row => <li key={row.orderId}>
          <Link href={`/admin/orders/${encodeURIComponent(row.orderId)}`}><code dir="ltr">{row.orderId}</code></Link>{" · "}
          {({ PAYMENT_CONFIRMED: "پرداخت تأییدشده", PAYMENT_CONFIRMED_ACTIVATION_PENDING: "پرداخت تأییدشده؛ دسترسی نیازمند بررسی", KNOWN_AUTHORITY_PENDING_VERIFICATION: "شناسه درگاه موجود؛ نتیجه نیازمند بررسی", INITIATION_OUTCOME_UNKNOWN: "نتیجه ایجاد پرداخت نامشخص؛ نیازمند تطبیق با درگاه" } as Record<string,string>)[row.state] ?? "نیازمند بررسی"}
        </li>)}</ul>
      </details> : null}
      {!data ? (
        <Notice tone="error" title="خطا">
          دریافت لاگ ممکن نشد.
        </Notice>
      ) : data.items.length === 0 ? (
        <Notice tone="information" title="خالی">
          هنوز رویدادی ثبت نشده.
        </Notice>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>زمان</th>
                <th>اقدام</th>
                <th>خلاصه</th>
                <th>بازیگر</th>
                <th>موجودیت</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((row) => (
                <tr key={row.id}>
                  <td>{formatDateFa(row.createdAt)}</td>
                  <td>
                    <code>{row.action}</code>
                  </td>
                  <td>{row.summary}
                    {row.action === "application.error" && row.metadata ? <p>
                      <code dir="ltr">{row.metadata.service} · {row.metadata.operation} · {row.metadata.status}</code>
                    </p> : null}
                  </td>
                  <td>{row.actor?.displayName ?? "سیستم"}</td>
                  <td className="admin-table__muted">
                    {row.entityType}
                    {row.entityId ? ` · ${row.entityId}` : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="admin-page__hint">
            {data.total.toLocaleString("fa-IR")} رویداد
          </p>
        </div>
      )}
    </section>
  );
}
