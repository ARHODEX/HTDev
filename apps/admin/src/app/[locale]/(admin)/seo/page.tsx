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
import { Button } from "@/components/ui/button";
import {
  fetchAdminSecuritySummary,
  fetchAdminSeoAiStatus,
  fetchAdminSeoContentAudit,
  fetchAdminSeoGoogleStatus,
  fetchAdminSeoOverview,
} from "@/lib/admin";
import { publicWebUrl } from "@/lib/site-url";
import { requireAdminPage } from "@/lib/require-admin";

export default async function SeoCenterPage() {
  await requireAdminPage("/seo");
  const [overview, audit, ai, security, google] = await Promise.all([
    fetchAdminSeoOverview(),
    fetchAdminSeoContentAudit(),
    fetchAdminSeoAiStatus(),
    fetchAdminSecuritySummary(),
    fetchAdminSeoGoogleStatus(),
  ]);

  const web = publicWebUrl();
  const rows = [
    ...(audit?.courses ?? []).map((r) => ({ ...r, kind: "دوره" as const })),
    ...(audit?.articles ?? []).map((r) => ({ ...r, kind: "مقاله" as const })),
  ].sort((a, b) => a.score - b.score);

  return (
    <div>
      <DxcPageHeader
        eyebrow="سئو"
        title="مرکز عملیات سئو"
        description="بررسی‌های داخلی روی متا و noIndex — نه رتبهٔ SERP."
        actions={
          <div className="flex gap-2">
            <Link href="/seo/google">
              <Button size="sm" variant="outline" type="button">
                Google
              </Button>
            </Link>
            <Link href="/journal">
              <Button size="sm" variant="outline" type="button">
                مقالات
              </Button>
            </Link>
          </div>
        }
      />

      {!overview ? (
        <DxcErrorState title="خطا" description="دریافت نمای کلی سئو ممکن نشد." />
      ) : (
        <DxcMetricGrid>
          <DxcMetricCard
            label="دوره بدون متای کامل"
            value={overview.coursesMissingMeta.toLocaleString("fa-IR")}
          />
          <DxcMetricCard
            label="مقاله بدون متای کامل"
            value={overview.articlesMissingMeta.toLocaleString("fa-IR")}
          />
          <DxcMetricCard
            label="منتشر + noIndex"
            value={overview.publishedNoIndex.toLocaleString("fa-IR")}
          />
          <DxcMetricCard
            label="دستیار AI"
            value={ai?.configured ? "فعال" : "بدون کلید"}
          />
        </DxcMetricGrid>
      )}

      <DxcPanel title="فنی و ایندکس" className="mb-6">
        <ul className="list-inside list-disc space-y-2 text-sm text-gray-600 dark:text-gray-300">
          <li>
            Sitemap:{" "}
            <a
              href={`${web}${overview?.sitemapPath ?? "/sitemap.xml"}`}
              className="text-brand-500"
            >
              {overview?.sitemapPath ?? "/sitemap.xml"}
            </a>
          </li>
          <li>
            Robots:{" "}
            <a
              href={`${web}${overview?.robotsPath ?? "/robots.txt"}`}
              className="text-brand-500"
            >
              {overview?.robotsPath ?? "/robots.txt"}
            </a>
          </li>
          <li className="flex flex-wrap items-center gap-2">
            Google:{" "}
            <DxcStatusChip
              status={
                google?.connected
                  ? "ok"
                  : google?.credentialsPresent
                    ? "attention"
                    : "unavailable"
              }
              label={google?.code ?? "UNKNOWN"}
            />
            {google?.message ?? "—"}
          </li>
        </ul>
      </DxcPanel>

      <DxcPanel title="محتوای نیازمند توجه" className="mb-6">
        {rows.length === 0 ? (
          <DxcEmptyState title="موردی نیست" />
        ) : (
          <DxcDataTable headers={["عنوان", "نوع", "امتیاز", "بحرانی"]}>
            {rows.slice(0, 25).map((row) => (
              <DxcRow
                key={`${row.kind}-${row.id}`}
                cells={[
                  row.title,
                  row.kind,
                  row.score.toLocaleString("fa-IR"),
                  row.critical.toLocaleString("fa-IR"),
                ]}
              />
            ))}
          </DxcDataTable>
        )}
      </DxcPanel>

      <DxcPanel title="امنیت (۷ روز)">
        {!security || Object.keys(security.counts).length === 0 ? (
          <DxcEmptyState title="رویداد مشکوکی ثبت نشده" />
        ) : (
          <ul className="space-y-1 text-sm text-gray-600 dark:text-gray-300">
            {Object.entries(security.counts).map(([type, count]) => (
              <li key={type}>
                {type}: {count.toLocaleString("fa-IR")}
              </li>
            ))}
          </ul>
        )}
      </DxcPanel>
    </div>
  );
}