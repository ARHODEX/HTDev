import { requireAdminPage } from "../../../components/admin/require-owner";
import Link from "next/link";
import { SystemSettingsCenter } from "../../../components/admin/settings/system-settings-center";
import {
  AdminPageHeader,
  AdminPageContainer,
  AdminSurface,
} from "../../../components/admin/control/primitives";

export default async function AdminSettingsPage() {
  await requireAdminPage("/admin/settings");
  return (
    <AdminPageContainer>
      <section className="admin-page" aria-labelledby="admin-settings-heading">
      <AdminPageHeader
        eyebrow="سیستم · Wave 8"
        title="فضای کاری تنظیمات"
        description="پیکربندی از SystemConfigEntry و مدل‌های موجود. سکرت ماسک‌شده را جای مقدار واقعی نگذارید. تغییرات حساس در ممیزی ثبت می‌شود."
        actions={
          <>
            <Link href="/admin/integrations" className="dxc-row-actions__btn">
              یکپارچه‌سازی‌ها
            </Link>
            <Link href="/admin/security" className="dxc-row-actions__btn">
              امنیت
            </Link>
            <Link href="/admin/activity" className="dxc-row-actions__btn">
              ممیزی
            </Link>
          </>
        }
      />
      <AdminSurface className="dxc-editor-shell">
        <SystemSettingsCenter />
      </AdminSurface>
    </section>
    </AdminPageContainer>
  );
}
