import { requireAdminPage } from "../../../components/admin/require-owner";
import Link from "next/link";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminKpiStat,
  AdminPageHeader,
  AdminSectionHeader,
  AdminStatusIndicator,
  AdminSurface,
  AdminPageContainer,
} from "../../../components/admin/control/primitives";
import {
  AdminDataTable,
  type DataTableColumn,
} from "../../../components/admin/control/data-table";
import {
  fetchAdminSecurity,
  formatDateFa,
  type AdminSecurityEvent,
} from "../../../lib/admin";

const TYPE_LABEL: Record<string, string> = {
  SUSPICIOUS_PATH: "مسیر مشکوک",
  RATE_LIMIT: "محدودیت نرخ",
  UNAUTHORIZED_ADMIN: "دسترسی ادمین رد شد",
  AUTH_FAILURE: "شکست احراز هویت",
  API_ABUSE: "سوءاستفاده API",
};

const REASON_LABEL: Record<string, string> = {
  invalid_or_expired_otp: "OTP نامعتبر یا منقضی",
};

export default async function AdminSecurityPage() {
  await requireAdminPage("/admin/security");
  const data = await fetchAdminSecurity();

  const columns: DataTableColumn<AdminSecurityEvent>[] = [
    {
      id: "time",
      header: "زمان",
      cell: (row) => formatDateFa(row.createdAt),
    },
    {
      id: "type",
      header: "نوع",
      cell: (row) => (
        <AdminStatusIndicator
          status="critical"
          label={TYPE_LABEL[row.type] ?? row.type}
        />
      ),
    },
    {
      id: "ip",
      header: "IP",
      cell: (row) =>
        row.ipAddress ? (
          <code dir="ltr">{row.ipAddress}</code>
        ) : row.ipFingerprint ? (
          <span className="dxc-table__muted" title="اثرانگشت هش IP">
            <code dir="ltr">#{row.ipFingerprint}</code>
          </span>
        ) : (
          "—"
        ),
    },
    {
      id: "path",
      header: "مسیر",
      cell: (row) => (
        <code dir="ltr">{row.path}</code>
      ),
    },
    {
      id: "method",
      header: "متد",
      cell: (row) => row.method ?? "—",
    },
    {
      id: "detail",
      header: "جزئیات",
      cell: (row) => {
        const reason = row.reason
          ? (REASON_LABEL[row.reason] ?? row.reason)
          : null;
        const ua = row.userAgent?.slice(0, 48) ?? null;
        if (!reason && !row.phoneMasked && !row.actor && !ua) {
          return <span className="dxc-table__muted">—</span>;
        }
        return (
          <div className="dxc-table__muted" style={{ maxWidth: "14rem" }}>
            {reason ? <div>{reason}</div> : null}
            {row.phoneMasked ? (
              <div>
                تلفن: <code dir="ltr">{row.phoneMasked}</code>
              </div>
            ) : null}
            {row.actor ? <div>عامل: {row.actor}</div> : null}
            {ua ? (
              <div dir="ltr" title={row.userAgent ?? undefined}>
                {ua}
                {(row.userAgent?.length ?? 0) > 48 ? "…" : ""}
              </div>
            ) : null}
          </div>
        );
      },
    },
  ];

  return (
    <AdminPageContainer>
      <section className="admin-page" aria-labelledby="admin-security-heading">
      <AdminPageHeader
        eyebrow="امنیت · Wave 8"
        title="مرکز عملیات امنیت"
        description="رویدادهای SecurityEvent ثبت‌شده در سرور — IP، UA و دلیل شکست برای OWNER. نبود هشدار به معنای امنیت کامل نیست."
        actions={
          <>
            <Link href="/admin/activity" className="dxc-row-actions__btn">
              ممیزی ادمین
            </Link>
            <Link href="/admin/settings" className="dxc-row-actions__btn">
              تنظیمات سیستم
            </Link>
            <Link href="/admin/integrations" className="dxc-row-actions__btn">
              یکپارچه‌سازی‌ها
            </Link>
          </>
        }
      />

      {!data ? (
        <AdminErrorState
          title="خطا"
          description="دریافت رویدادهای امنیتی ممکن نشد."
        />
      ) : (
        <>
          <div className="dxc-kpi-grid" style={{ marginBottom: "1rem" }}>
            {Object.entries(TYPE_LABEL).map(([type, label]) => (
              <AdminKpiStat
                key={type}
                label={label}
                value={(data.summary.counts[type] ?? 0).toLocaleString("fa-IR")}
                hint={`${data.summary.days.toLocaleString("fa-IR")} روز اخیر`}
                tone={
                  (data.summary.counts[type] ?? 0) > 0 ? "warning" : "neutral"
                }
              />
            ))}
          </div>

          <AdminSurface className="dxc-orders-panel">
            <AdminSectionHeader
              title="کنترل‌های پشتیبانی‌شده"
              description="رویدادهای SecurityEvent + سیاست OWNER. فایروال، اسکن بدافزار یا IDS در محصول وجود ندارد. نبود هشدار ≠ امن بودن سیستم."
            />
            <ul className="admin-realtime-notes">
              <li>
                احراز هویت OWNER و نشست: از مسیر OTP موجود — بدون تغییر معماری.
              </li>
              <li>
                تنظیمات نرخ/OTP و VideoSecuritySetting عملیاتی از{" "}
                <Link href="/admin/settings">تنظیمات سیستم</Link> (دسته امنیت و
                رسانه) — فقط فیلدهایی که سرویس پخش واقعاً می‌خواند.
              </li>
              <li>
                امنیت دسترسی ویدئو و entitlement: Wave 7 / Wave A؛ عملیات مخرب
                مهاجرت یا license در این صفحه اجرا نمی‌شود.
              </li>
              <li>
                ممیزی اقدامات حساس:{" "}
                <Link href="/admin/activity">مرکز فعالیت</Link>.
              </li>
            </ul>
          </AdminSurface>

          <AdminSurface className="dxc-orders-panel">
            <AdminSectionHeader title="رویدادهای اخیر" />
            <AdminDataTable
              columns={columns}
              rows={data.events}
              caption="رویدادهای امنیتی"
              empty={
                <AdminEmptyState
                  title="رویدادی ثبت نشده"
                  description="این به معنای نبود تهدید نیست؛ فقط هیچ ردیفی در DB نیست."
                />
              }
            />
          </AdminSurface>
        </>
      )}
    </section>
    </AdminPageContainer>
  );
}
