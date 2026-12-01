import { getLocale, getTranslations } from "next-intl/server";
import { copy } from "@/i18n/copy";
import {
  DxcErrorState,
  DxcMetricCard,
  DxcMetricGrid,
  DxcPageHeader,
  DxcPanel,
} from "@/components/dxc/page-kit";
import { DxcStatusChip } from "@/components/dxc/status-chip";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { fetchAiStudioStatus, formatDateFa } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

export default async function AiStudioHomePage() {
  const locale = await getLocale();
  const nav = await getTranslations("sidebar.items");

  await requireAdminPage("/ai-studio");
  const status = await fetchAiStudioStatus();

  return (
    <div>
      <DxcPageHeader
        eyebrow={nav("aiStudio")}
        title={nav("aiHome")}
        description={copy(locale, "m7b7e2e702266")}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/ai-studio/settings">
              <Button variant="outline" size="sm" type="button">
                {copy(locale, "m98bfeaf67861")}</Button>
            </Link>
            <Link href="/ai-studio/history">
              <Button variant="outline" size="sm" type="button">
                {copy(locale, "mc0e325c302c6")}</Button>
            </Link>
            <Link href="/integrations">
              <Button size="sm" type="button">
                {copy(locale, "m37293de49d17")}</Button>
            </Link>
          </div>
        }
      />

      {!status ? (
        <DxcErrorState
          title={copy(locale, "mb6f51cadc402")}
          description={copy(locale, "mc5e29e3c0a25")}
        />
      ) : (
        <>
          <DxcMetricGrid>
            <DxcMetricCard
              label={copy(locale, "mf96cfbf1d76a")}
              value={status.provider.id ?? "—"}
              hint={status.defaultModel ?? undefined}
            />
            <DxcMetricCard
              label={copy(locale, "m4cec9a181404")}
              value={status.usage.monthEstimatedCostUsd.toFixed(4)}
              hint={copy(locale, "m9f1138296b89", { v0: status.usage.dayEstimatedCostUsd.toFixed(4) })}
            />
            <DxcMetricCard
              label={copy(locale, "m89437b834fcc")}
              value={status.jobs.waitingApproval}
              hint={copy(locale, "m558bf3c6eda6", { v0: status.jobs.active, v1: status.jobs.failedRecent })}
            />
            <div className="flex flex-col gap-[15px] rounded-[8px] bg-white p-5 text-ink shadow-[0_0_4px_rgba(0,0,0,0.15)] dark:bg-gray-900 dark:text-white">
              <p className="text-theme-xs text-gray-500">{copy(locale, "mf96cfbf1d76a")}</p>
              <DxcStatusChip
                status={
                  status.provider.configured
                    ? status.provider.lastError
                      ? "critical"
                      : "ok"
                    : "attention"
                }
                label={
                  status.provider.configured
                    ? status.provider.lastError
                      ? copy(locale, "m5c8c2cd462b6")
                      : copy(locale, "m96e9944e6c0c")
                    : copy(locale, "m866f6a8ed4f5")
                }
              />
              <p className="mt-1 text-theme-xs text-gray-400" dir="ltr">
                {status.provider.secretMasked ?? "—"}
                {status.provider.lastTestedAt
                  ? ` · ${formatDateFa(locale, status.provider.lastTestedAt)}`
                  : ""}
              </p>
            </div>
          </DxcMetricGrid>

          <DxcPanel title={copy(locale, "mddd8d00bbd51")}>
            <div className="flex flex-wrap gap-2">
              {[
                ["/ai-studio/research", nav("aiResearch")],
                ["/ai-studio/articles", nav("aiArticles")],
                ["/ai-studio/courses", nav("aiCourses")],
                ["/ai-studio/review", nav("aiReview")],
                ["/ai-studio/seo-intelligence", nav("aiSeo")],
                ["/ai-studio/keywords", nav("aiKeywords")],
              ].map(([href, label]) => (
                <Link key={href} href={href}>
                  <Button variant="outline" size="sm" type="button">
                    {label}
                  </Button>
                </Link>
              ))}
            </div>
          </DxcPanel>
        </>
      )}
    </div>
  );
}