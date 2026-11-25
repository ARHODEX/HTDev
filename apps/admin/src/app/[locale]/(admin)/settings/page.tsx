import { SystemSettingsCenter } from "@/components/dxc/settings/system-settings-center";
import {
  DxcButton,
  DxcLink,
  DxcPageHeader,
} from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function SettingsPage() {
  await requireAdminPage("/settings");

  return (
    <div>
      <DxcPageHeader
        eyebrow="سیستم"
        title="تنظیمات سیستم"
        description="مرکز عملیاتی SystemConfig: مشاهده، جست‌وجو، اعتبارسنجی و ذخیرهٔ تنظیمات واقعی — سکرت‌ها write-only و ماسک‌شده."
        actions={
          <>
            <DxcLink href="/integrations">
              <DxcButton size="sm" variant="outline">
                یکپارچه‌سازی‌ها
              </DxcButton>
            </DxcLink>
            <DxcLink href="/payments">
              <DxcButton size="sm" variant="outline">
                درگاه‌ها
              </DxcButton>
            </DxcLink>
            <DxcLink href="/security">
              <DxcButton size="sm" variant="outline">
                امنیت
              </DxcButton>
            </DxcLink>
          </>
        }
      />
      <SystemSettingsCenter />
    </div>
  );
}
