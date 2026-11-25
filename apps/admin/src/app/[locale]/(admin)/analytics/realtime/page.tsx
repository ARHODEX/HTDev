import { RealtimeRefresh } from "@/components/dxc/realtime-refresh";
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
import { Link } from "@/i18n/navigation";
import { fetchAdminRealtime, formatDateFa } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

export const dynamic = "force-dynamic";

export default async function RealtimeAnalyticsPage() {
  await requireAdminPage("/analytics/realtime");
  const data = await fetchAdminRealtime();
  const generatedAt = new Date().toISOString();

  return (
    <div>
      <DxcPageHeader
        eyebrow="تحلیل"
        title="فعالیت لحظه‌ای"
        description={data?.definition ?? "نشست‌های آنلاین first-party."}
        actions={<RealtimeRefresh />}
      />

      {!data ? (
        <DxcErrorState title="خطا" description="دریافت realtime ممکن نشد." />
      ) : (
        <>
          <DxcMetricGrid>
            <DxcMetricCard
              label="نشست آنلاین"
              value={data.activeSessions.toLocaleString("fa-IR")}
            />
            <DxcMetricCard
              label="پنجره (ثانیه)"
              value={data.onlineWindowSeconds}
            />
            <DxcMetricCard label="تازگی" value={formatDateFa(generatedAt)} />
          </DxcMetricGrid>

          <DxcPanel title="نشست‌های فعال">
            {data.items.length === 0 ? (
              <DxcEmptyState title="کسی آنلاین نیست" />
            ) : (
              <DxcDataTable
                headers={[
                  "کاربر",
                  "مسیر",
                  "دستگاه",
                  "آخرین فعالیت",
                ]}
              >
                {data.items.map((s) => (
                  <DxcRow
                    key={s.sessionId}
                    cells={[
                      s.authenticated
                        ? s.userLabel || s.username || s.userId
                        : "مهمان",
                      s.currentPath ?? s.firstPath ?? "—",
                      s.deviceCategory ?? "—",
                      formatDateFa(s.lastSeenAt),
                    ]}
                  />
                ))}
              </DxcDataTable>
            )}
          </DxcPanel>

          <p className="mt-4 text-sm text-gray-500">
            <Link href="/analytics/traffic" className="text-brand-500">
              لاگ ترافیک
            </Link>
          </p>
        </>
      )}
    </div>
  );
}