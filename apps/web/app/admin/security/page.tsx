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
import { fetchAdminSecurity, formatDateFa } from "../../../lib/admin";

const TYPE_LABEL: Record<string, string> = {
  SUSPICIOUS_PATH: "مسیر مشکوک",
  RATE_LIMIT: "محدودیت نرخ",
  UNAUTHORIZED_ADMIN: "دسترسی ادمین رد شد",
  AUTH_FAILURE: "شکست احراز هویت",
  API_ABUSE: "سوءاستفاده API",
};

type SecurityEvent = {
  id: string;
  type: string;
  path: string;
  method: string | null;
  userAgent: string | null;
  createdAt: string;
};

export default async function AdminSecurityPage() {
  await requireAdminPage("/admin/security");
  const data = await fetchAdminSecurity();

  const columns: DataTableColumn<SecurityEvent>[] = [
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
      id: "ua",
      header: "UA",
      cell: (row) => (
        <span className="dxc-table__muted">
          {(row.userAgent ?? "—").slice(0, 48)}
        </span>
      ),
    },
  ];

  return (
    <AdminPageContainer>
      <section className="admin-page" aria-labelledby="admin-security-heading">
      <AdminPageHeader
        eyebrow="امنیت · Wave 8"
        title="مرکز عملیات امنیت"
        description="رویدادهای SecurityEvent ثبت‌شده در سرور. نبود هشدار به معنای امنیت کامل نیست. IP خام و سکرت نمایش داده نمی‌شود."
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
              rows={data.events as SecurityEvent[]}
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
