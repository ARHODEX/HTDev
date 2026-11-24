import Link from "next/link";
import { requireAdminPage } from "../../../components/admin/require-owner";
import {
  AdminErrorState,
  AdminMetricCard,
  AdminPageHeader,
  AdminSectionHeader,
  AdminStatusIndicator,
  AdminSurface,
  AdminPageContainer,
} from "../../../components/admin/control/primitives";
import { fetchAiStudioStatus, formatDateFa } from "../../../lib/admin";

export default async function AiStudioCommandCenterPage() {
  await requireAdminPage("/admin/ai-studio");

  let status: Awaited<ReturnType<typeof fetchAiStudioStatus>> | null = null;
  let error: string | null = null;
  try {
    status = await fetchAiStudioStatus();
  } catch (e) {
    error =
      e instanceof Error
        ? e.message
        : "دریافت وضعیت AI Studio ناموفق بود. آیا AI_STUDIO_V1 فعال است؟";
  }

  return (
    <AdminPageContainer>
      <div className="dxc-ai-hero">
        <AdminPageHeader
          eyebrow="AI Product"
          title="DXCode AI Studio"
          description="تحقیق، تولید، بازبینی و انتشار محتوا با کنترل انسانی — Secret هرگز به مرورگر برنمی‌گردد."
          actions={
            <div className="admin-actions-row">
              <Link
                className="button button--ghost"
                href="/admin/ai-studio/settings"
              >
                تنظیمات
              </Link>
              <Link
                className="button button--ghost"
                href="/admin/ai-studio/history"
              >
                تاریخچه
              </Link>
              <Link className="button button--primary" href="/admin/integrations">
                کلیدها
              </Link>
            </div>
          }
        />
        {!error && status ? (
          <div className="dxc-quick-actions" aria-label="خطوط تولید">
            <Link href="/admin/ai-studio/research">Research Lab</Link>
            <Link href="/admin/ai-studio/articles">Article Studio</Link>
            <Link href="/admin/ai-studio/courses">Course Studio</Link>
            <Link href="/admin/ai-studio/review">Review Queue</Link>
          </div>
        ) : null}
      </div>

      {error ? <AdminErrorState title="خطا" description={error} /> : null}

      {!error && status ? (
        <>
          <div className="dxc-kpi-grid" aria-label="وضعیت و مصرف">
            <AdminMetricCard
              label="Provider"
              value={status.provider.id ?? "—"}
              hint={status.defaultModel ?? "بدون مدل پیش‌فرض"}
              icon="AI"
              tone="cyan"
            />
            <AdminSurface as="article" className="dxc-metric-card">
              <p className="dxc-kpi__label">اتصال</p>
              <AdminStatusIndicator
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
                      ? "خطا در آخرین تست"
                      : "پیکربندی‌شده"
                    : "پیکربندی نشده"
                }
              />
              <p className="dxc-kpi__hint" dir="ltr">
                {status.provider.secretMasked ?? "no key"}
                {status.provider.lastTestedAt
                  ? ` · ${formatDateFa(status.provider.lastTestedAt)}`
                  : ""}
              </p>
            </AdminSurface>
            <AdminMetricCard
              label="هزینه ماه (USD · EST.)"
              value={status.usage.monthEstimatedCostUsd.toFixed(4)}
              hint={`امروز ${status.usage.dayEstimatedCostUsd.toFixed(4)}`}
              tone="cobalt"
              icon="$"
            />
            <AdminMetricCard
              label="منتظر تأیید"
              value={String(status.jobs.waitingApproval)}
              hint={`${status.jobs.active} جاب فعال · ${status.jobs.failedRecent} خطای ۷روز`}
              href="/admin/ai-studio/review"
              tone={
                status.jobs.waitingApproval > 0 ? "warning" : "neutral"
              }
              icon="Rev"
            />
          </div>

          {status.provider.lastError ? (
            <div className="dxc-banner" role="status">
              <strong>آخرین خطای Provider</strong>
              {status.provider.lastError}
            </div>
          ) : null}

          <AdminSurface>
            <AdminSectionHeader
              title="لولهٔ محتوا"
              description="انتشار فقط با تأیید انسان. اعداد از API واقعی AI Studio."
            />
            <div className="dxc-kpi-grid">
              <AdminMetricCard
                label="توکن ورودی ماه"
                value={String(status.usage.monthPromptTokens)}
              />
              <AdminMetricCard
                label="توکن خروجی ماه"
                value={String(status.usage.monthCompletionTokens)}
              />
              <AdminMetricCard
                label="پیش‌نویس مقاله لینک‌شده"
                value={String(status.content.articlesDraftLinked)}
                href="/admin/ai-studio/articles"
              />
              <AdminMetricCard
                label="جاب فعال"
                value={String(status.jobs.active)}
                href="/admin/ai-studio/history"
              />
            </div>
          </AdminSurface>
        </>
      ) : null}
    </AdminPageContainer>
  );
}
