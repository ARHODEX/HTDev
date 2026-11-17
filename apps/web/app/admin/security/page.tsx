import Link from "next/link";
import { Badge, Notice } from "@zharfa/ui";
import { fetchAdminSecurity, formatDateFa } from "../../../lib/admin";

const TYPE_LABEL: Record<string, string> = {
  SUSPICIOUS_PATH: "مسیر مشکوک",
  RATE_LIMIT: "محدودیت نرخ",
  UNAUTHORIZED_ADMIN: "دسترسی ادمین رد شد",
  AUTH_FAILURE: "شکست احراز هویت",
  API_ABUSE: "سوءاستفاده API",
};

export default async function AdminSecurityPage() {
  const data = await fetchAdminSecurity();

  return (
    <section className="admin-page" aria-labelledby="admin-security-heading">
      <header className="admin-page__header">
        <div>
          <p className="admin-page__eyebrow">امنیت</p>
          <h1 id="admin-security-heading" className="admin-page__title">
            مرکز امنیت
          </h1>
          <p className="admin-page__subtitle">
            رویدادهای امنیتی ثبت‌شده در سرور — بدون IP خام و بدون سکرت.
          </p>
        </div>
        <Link href="/admin/activity" className="admin-range__submit">
          گزارش فعالیت ادمین
        </Link>
      </header>

      {!data ? (
        <Notice tone="error" title="خطا">
          دریافت رویدادهای امنیتی ممکن نشد.
        </Notice>
      ) : (
        <>
          <section className="admin-kpis" aria-label="خلاصه امنیت">
            <div className="admin-kpis__grid">
              {Object.entries(TYPE_LABEL).map(([type, label]) => (
                <article key={type} className="admin-kpi" data-tone="warning">
                  <p className="admin-kpi__label">{label}</p>
                  <p className="admin-kpi__value">
                    {(data.summary.counts[type] ?? 0).toLocaleString("fa-IR")}
                  </p>
                  <p className="admin-kpi__hint">
                    {data.summary.days.toLocaleString("fa-IR")} روز اخیر
                  </p>
                </article>
              ))}
            </div>
          </section>

          <Notice tone="information" title="محدودیت داده">
            فعلاً مسیرهای مشکوک لبه و شکست OTP ثبت می‌شوند. انواع دیگر enum تا
            وقتی منبع رویداد وصل نشود صفر می‌مانند.
          </Notice>

          {data.events.length === 0 ? (
            <Notice tone="information" title="خالی">
              هنوز رویداد امنیتی ثبت نشده.
            </Notice>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>زمان</th>
                    <th>نوع</th>
                    <th>مسیر</th>
                    <th>متد</th>
                    <th>UA</th>
                  </tr>
                </thead>
                <tbody>
                  {data.events.map((row) => (
                    <tr key={row.id}>
                      <td>{formatDateFa(row.createdAt)}</td>
                      <td>
                        <Badge status="failure">
                          {TYPE_LABEL[row.type] ?? row.type}
                        </Badge>
                      </td>
                      <td>
                        <code>{row.path}</code>
                      </td>
                      <td>{row.method ?? "—"}</td>
                      <td className="admin-table__muted">
                        {(row.userAgent ?? "—").slice(0, 48)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}
