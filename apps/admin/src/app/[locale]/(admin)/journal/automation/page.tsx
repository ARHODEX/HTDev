import { ContentAutomationRunForm } from "@/components/dxc/content-automation-form";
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
import {
  fetchContentAutomationKeywords,
  fetchContentAutomationStatus,
  formatDateFa,
} from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

export default async function JournalAutomationPage() {
  await requireAdminPage("/journal/automation");
  const [status, keywords] = await Promise.all([
    fetchContentAutomationStatus(),
    fetchContentAutomationKeywords(),
  ]);

  return (
    <div>
      <DxcPageHeader
        eyebrow="ژورنال"
        title="اتوماسیون مقالات"
        description="کرون، کیوردها و اجراهای اخیر — بدون دادهٔ ساختگی."
      />

      {!status ? (
        <DxcErrorState title="خطا" description="دریافت وضعیت اتوماسیون ممکن نشد." />
      ) : (
        <>
          <DxcMetricGrid>
            <DxcMetricCard
              label="فعال"
              value={status.enabled ? "بله" : "خیر"}
            />
            <DxcMetricCard
              label="کیوردهای فعال"
              value={status.activeKeywords}
            />
            <DxcMetricCard label="سقف هفتگی" value={status.weeklyLimit} />
            <DxcMetricCard
              label="AI"
              value={status.aiConfigured ? "پیکربندی‌شده" : "ندارد"}
            />
          </DxcMetricGrid>

          <DxcPanel title="اجرای دستی" className="mb-6">
            <ContentAutomationRunForm />
          </DxcPanel>

          <DxcPanel title="اجراهای اخیر" className="mb-6">
            {status.recentRuns.length === 0 ? (
              <DxcEmptyState title="اجرایی ثبت نشده" />
            ) : (
              <DxcDataTable headers={["کیورد", "وضعیت", "پایان"]}>
                {status.recentRuns.map((run) => (
                  <DxcRow
                    key={run.id}
                    cells={[
                      run.keyword.keyword,
                      <DxcStatusChip
                        key="s"
                        status={
                          run.status === "PUBLISHED"
                            ? "ok"
                            : run.status === "FAILED"
                              ? "critical"
                              : "attention"
                        }
                        label={run.status}
                      />,
                      run.finishedAt
                        ? formatDateFa(run.finishedAt)
                        : "—",
                    ]}
                  />
                ))}
              </DxcDataTable>
            )}
          </DxcPanel>

          <DxcPanel title="کیوردها">
            {!keywords || keywords.length === 0 ? (
              <DxcEmptyState title="کیوردی نیست" />
            ) : (
              <DxcDataTable headers={["کلمه", "خوشه", "اولویت", "وضعیت"]}>
                {keywords.slice(0, 40).map((k) => (
                  <DxcRow
                    key={k.id}
                    cells={[k.keyword, k.cluster, String(k.priority), k.status]}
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