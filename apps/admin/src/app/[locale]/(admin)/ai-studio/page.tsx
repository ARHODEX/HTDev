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
  await requireAdminPage("/ai-studio");
  const status = await fetchAiStudioStatus();

  return (
    <div>
      <DxcPageHeader
        eyebrow="AI Product"
        title="DXCode AI Studio"
        description="ابزارهای عمیق AI Studio. دستیار روی همه صفحات دکمه شناور است، نه آیتم منو. انتشار بدون بازبینی فقط وقتی استاندارد QA، تنظیم سیستم و مجوز اجازه بدهند."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/ai-studio/settings">
              <Button variant="outline" size="sm" type="button">
                تنظیمات
              </Button>
            </Link>
            <Link href="/ai-studio/history">
              <Button variant="outline" size="sm" type="button">
                تاریخچه
              </Button>
            </Link>
            <Link href="/integrations">
              <Button size="sm" type="button">
                کلیدها
              </Button>
            </Link>
          </div>
        }
      />

      {!status ? (
        <DxcErrorState
          title="خطا"
          description="دریافت وضعیت AI Studio ممکن نشد (AI_STUDIO_V1 یا مجوز)."
        />
      ) : (
        <>
          <DxcMetricGrid>
            <DxcMetricCard
              label="Provider"
              value={status.provider.id ?? "—"}
              hint={status.defaultModel ?? undefined}
            />
            <DxcMetricCard
              label="هزینه ماه (USD)"
              value={status.usage.monthEstimatedCostUsd.toFixed(4)}
              hint={`امروز ${status.usage.dayEstimatedCostUsd.toFixed(4)}`}
            />
            <DxcMetricCard
              label="منتظر تأیید"
              value={status.jobs.waitingApproval}
              hint={`${status.jobs.active} فعال · ${status.jobs.failedRecent} خطا`}
            />
            <div className="rounded-xl border border-gray-100 p-4 dark:border-gray-800">
              <p className="text-theme-xs text-gray-500">اتصال</p>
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
                      ? "خطا در تست"
                      : "پیکربندی‌شده"
                    : "پیکربندی نشده"
                }
              />
              <p className="mt-1 text-theme-xs text-gray-400" dir="ltr">
                {status.provider.secretMasked ?? "no key"}
                {status.provider.lastTestedAt
                  ? ` · ${formatDateFa(status.provider.lastTestedAt)}`
                  : ""}
              </p>
            </div>
          </DxcMetricGrid>

          <DxcPanel title="خطوط تولید">
            <div className="flex flex-wrap gap-2">
              {[
                ["/ai-studio/research", "Research"],
                ["/ai-studio/articles", "Articles"],
                ["/ai-studio/courses", "Courses"],
                ["/ai-studio/review", "Review"],
                ["/ai-studio/seo-intelligence", "SEO Intel"],
                ["/ai-studio/keywords", "Keywords"],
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