import {
  DxcDataTable,
  DxcEmptyState,
  DxcErrorState,
  DxcMetricCard,
  DxcMetricGrid,
  DxcPageHeader,
  DxcPanel,
  DxcRow,
} from "@/components/dxc/page-kit";
import { DxcStatusChip } from "@/components/dxc/status-chip";
import { Link } from "@/i18n/navigation";
import { fetchAdminSecurity, formatDateFa } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

const TYPE_LABEL: Record<string, string> = {
  SUSPICIOUS_PATH: "مسیر مشکوک",
  RATE_LIMIT: "محدودیت نرخ",
  UNAUTHORIZED_ADMIN: "دسترسی ادمین رد شد",
  AUTH_FAILURE: "شکست احراز هویت",
  API_ABUSE: "سوءاستفاده API",
};

export default async function SecurityPage() {
  await requireAdminPage("/security");
  const data = await fetchAdminSecurity();

  return (
    <div>
      <DxcPageHeader
        title="مرکز امنیت"
        description="خلاصه و رویدادهای اخیر از `/admin/security/*`."
        actions={
          <Link href="/analytics/realtime" className="text-sm text-brand-500">
            فعالیت لحظه‌ای
          </Link>
        }
      />

      {!data ? (
        <DxcErrorState title="خطا" description="دریافت دادهٔ امنیت ممکن نشد." />
      ) : (
        <>
          <DxcMetricGrid>
            <DxcMetricCard
              label={`پنجره (${data.summary.days} روز)`}
              value={Object.values(data.summary.counts)
                .reduce((a, b) => a + b, 0)
                .toLocaleString("fa-IR")}
            />
            {Object.entries(data.summary.counts).map(([type, count]) => (
              <DxcMetricCard
                key={type}
                label={TYPE_LABEL[type] ?? type}
                value={count.toLocaleString("fa-IR")}
              />
            ))}
          </DxcMetricGrid>

          <DxcPanel title="رویدادهای اخیر">
            {data.events.length === 0 ? (
              <DxcEmptyState title="رویدادی نیست" />
            ) : (
              <DxcDataTable headers={["زمان", "نوع", "مسیر", "متد"]}>
                {data.events.map((row) => (
                  <DxcRow
                    key={row.id}
                    cells={[
                      formatDateFa(row.createdAt),
                      <DxcStatusChip
                        key="t"
                        status="critical"
                        label={TYPE_LABEL[row.type] ?? row.type}
                      />,
                      <code key="p" dir="ltr" className="text-xs">
                        {row.path}
                      </code>,
                      row.method ?? "—",
                    ]}
                  />
                ))}
              </DxcDataTable>
            )}
          </DxcPanel>
        </>
      )}
    </div>
  );
}