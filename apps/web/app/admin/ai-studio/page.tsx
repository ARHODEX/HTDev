import Link from "next/link";
import { requireAdminPage } from "../../../components/admin/require-owner";
import {
  AdminErrorState,
  AdminKpiStat,
  AdminPageHeader,
  AdminSectionHeader,
  AdminStatusIndicator,
  AdminSurface,
  AdminPageContainer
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
      <AdminPageHeader
        title="DXCode AI Studio"
        description="مرکز فرمان هوش مصنوعی محتوا — تحقیق، تولید، بازبینی و انتشار با کنترل انسانی."
        actions={
          <div className="admin-actions-row">
            <Link className="button button--ghost" href="/admin/ai-studio/settings">
              تنظیمات AI
            </Link>
            <Link className="button button--ghost" href="/admin/ai-studio/history">
              تاریخچه اجرا
            </Link>
            <Link className="button button--primary" href="/admin/integrations">
              کلیدها / Integrations
            </Link>
          </div>
        }
      />

      {error ? <AdminErrorState title="خطا" description={error} /> : null}

      {!error && status ? (
        <>
          <AdminSurface>
            <AdminSectionHeader
              title="وضعیت Provider"
              description="اتصال واقعی به موتور هوش مصنوعی — بدون افشای Secret."
            />
            <div className="admin-kpi-grid">
              <AdminKpiStat
                label="Provider فعال"
                value={status.provider.id ?? "—"}
              />
              <AdminKpiStat
                label="مدل پیش‌فرض"
                value={status.defaultModel ?? "—"}
              />
              <div>
                <div className="dxc-kpi__label">وضعیت اتصال</div>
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
                <div className="dxc-table__muted" dir="ltr">
                  {status.provider.secretMasked ?? "no key"}
                  {status.provider.lastTestedAt
                    ? ` · tested ${formatDateFa(status.provider.lastTestedAt)}`
                    : ""}
                </div>
              </div>
            </div>
            {status.provider.lastError ? (
              <p className="dxc-table__muted">{status.provider.lastError}</p>
            ) : null}
          </AdminSurface>

          <AdminSurface>
            <AdminSectionHeader
              title="مصرف (تخمینی)"
              description="هزینه بر اساس گزارش قیمت Provider محاسبه می‌شود؛ دادهٔ صورتحساب Google نیست."
            />
            <div className="admin-kpi-grid">
              <AdminKpiStat
                label="توکن ورودی ماه"
                value={String(status.usage.monthPromptTokens)}
              />
              <AdminKpiStat
                label="توکن خروجی ماه"
                value={String(status.usage.monthCompletionTokens)}
              />
              <AdminKpiStat
                label="هزینه ماه (USD · ESTIMATED)"
                value={status.usage.monthEstimatedCostUsd.toFixed(4)}
              />
              <AdminKpiStat
                label="هزینه امروز (USD · ESTIMATED)"
                value={status.usage.dayEstimatedCostUsd.toFixed(4)}
              />
            </div>
          </AdminSurface>

          <AdminSurface>
            <AdminSectionHeader
              title="گردش کار"
              description="فازهای تحقیق، مقاله و دوره به‌تدریج فعال می‌شوند؛ انتشار فقط با تأیید انسان."
            />
            <div className="admin-kpi-grid">
              <AdminKpiStat label="جاب فعال" value={String(status.jobs.active)} />
              <AdminKpiStat
                label="منتظر تأیید"
                value={String(status.jobs.waitingApproval)}
              />
              <AdminKpiStat
                label="خطای ۷ روز"
                value={String(status.jobs.failedRecent)}
              />
              <AdminKpiStat
                label="پیش‌نویس مقاله لینک‌شده"
                value={String(status.content.articlesDraftLinked)}
              />
            </div>
            <div className="admin-actions-row">
              <Link className="button button--primary" href="/admin/ai-studio/articles">
                Article Studio
              </Link>
              <Link className="button button--secondary" href="/admin/ai-studio/courses">
                Course Studio
              </Link>
              <Link className="button button--ghost" href="/admin/ai-studio/research">
                Research
              </Link>
              <Link className="button button--ghost" href="/admin/ai-studio/review">
                Review
              </Link>
            </div>
          </AdminSurface>
        </>
      ) : null}
    </AdminPageContainer>
  );
}
