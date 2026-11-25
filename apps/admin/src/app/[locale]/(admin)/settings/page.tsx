import {
  DxcDataTable,
  DxcErrorState,
  DxcMetricCard,
  DxcMetricGrid,
  DxcPageHeader,
  DxcPanel,
  DxcRow,
  DxcButton,
  DxcLink,
} from "@/components/dxc/page-kit";
import { fetchAdminSettingsOverview, formatDateFa } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

export default async function SettingsPage() {
  await requireAdminPage("/settings");
  const data = await fetchAdminSettingsOverview();

  return (
    <div>
      <DxcPageHeader
        eyebrow="سیستم"
        title="تنظیمات"
        description="نمای کلی SystemConfig — ویرایش جزئیات در UI کامل (موج بعدی)."
        actions={
          <>
            <DxcLink href="/integrations">
              <DxcButton size="sm" variant="outline">
                یکپارچه‌سازی‌ها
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

      {!data ? (
        <DxcErrorState title="خطا" description="دریافت تنظیمات ناموفق بود." />
      ) : (
        <>
          <p className="mb-4 text-sm text-gray-500">
            تولید: {formatDateFa(data.generatedAt)}
          </p>
          <DxcMetricGrid>
            <DxcMetricCard
              label="کل تنظیمات"
              value={data.totals.settings.toLocaleString("fa-IR")}
            />
            <DxcMetricCard
              label="پیکربندی‌شده"
              value={data.totals.configured.toLocaleString("fa-IR")}
            />
            <DxcMetricCard
              label="ناموجود"
              value={data.totals.missing.toLocaleString("fa-IR")}
            />
            <DxcMetricCard
              label="سکرت"
              value={data.totals.secrets.toLocaleString("fa-IR")}
            />
          </DxcMetricGrid>

          <DxcPanel title="دسته‌ها">
            <DxcDataTable headers={["دسته", "کل", "پیکربندی", "ناموجود"]}>
              {data.categories.map((cat) => (
                <DxcRow
                  key={cat.id}
                  cells={[
                    <div key="l">
                      <p className="font-medium">{cat.label}</p>
                      <p className="text-xs text-gray-500">{cat.description}</p>
                    </div>,
                    cat.total.toLocaleString("fa-IR"),
                    cat.configured.toLocaleString("fa-IR"),
                    cat.missing.toLocaleString("fa-IR"),
                  ]}
                />
              ))}
            </DxcDataTable>
          </DxcPanel>
        </>
      )}
    </div>
  );
}