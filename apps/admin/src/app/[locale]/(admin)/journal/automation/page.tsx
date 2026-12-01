import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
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
  const locale = await getLocale();

  await requireAdminPage("/journal/automation");
  const [status, keywords] = await Promise.all([
    fetchContentAutomationStatus(),
    fetchContentAutomationKeywords(),
  ]);

  return (
    <div>
      <DxcPageHeader
        eyebrow={copy(locale, "maead5da3d569")}
        title={copy(locale, "m2e8c94e62954")}
        description={copy(locale, "m8c670f064dce")}
      />

      {!status ? (
        <DxcErrorState title={copy(locale, "mb6f51cadc402")} description={copy(locale, "m5d4148401d81")} />
      ) : (
        <>
          <DxcMetricGrid>
            <DxcMetricCard
              label={copy(locale, "m6f637966671d")}
              value={status.enabled ? copy(locale, "mafcb410b5cc2") : copy(locale, "ma7b8355e452b")}
            />
            <DxcMetricCard
              label={copy(locale, "m028500b46ac0")}
              value={status.activeKeywords}
            />
            <DxcMetricCard label={copy(locale, "m9f36ce1b60ae")} value={status.weeklyLimit} />
            <DxcMetricCard
              label="AI"
              value={status.aiConfigured ? copy(locale, "m96e9944e6c0c") : copy(locale, "m2caaa3e4d8f3")}
            />
          </DxcMetricGrid>

          <DxcPanel title={copy(locale, "ma317874c00b9")} className="mb-6">
            <ContentAutomationRunForm />
          </DxcPanel>

          <DxcPanel title={copy(locale, "m26eef6d7bee9")} className="mb-6">
            {status.recentRuns.length === 0 ? (
              <DxcEmptyState title={copy(locale, "mcc88aa364e8e")} />
            ) : (
              <DxcDataTable headers={[copy(locale, "md4d7fa7162be"), copy(locale, "m55518965c603"), copy(locale, "m7c072677aa7b")]}>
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
                        ? formatDateFa(locale, run.finishedAt)
                        : "—",
                    ]}
                  />
                ))}
              </DxcDataTable>
            )}
          </DxcPanel>

          <DxcPanel title={copy(locale, "m6e0c20723c04")}>
            {!keywords || keywords.length === 0 ? (
              <DxcEmptyState title={copy(locale, "m6a1f54dad91d")} />
            ) : (
              <DxcDataTable headers={[copy(locale, "m16536ea48366"), copy(locale, "m3e69ef651104"), copy(locale, "m390db7381358"), copy(locale, "m55518965c603")]}>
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