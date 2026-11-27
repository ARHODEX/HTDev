import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  DxcDataTable,
  DxcEmptyState,
  DxcErrorState,
  DxcFilterBar,
  DxcMetricCard,
  DxcMetricGrid,
  DxcPageHeader,
  DxcPanel,
  DxcRow,
  DxcButton,
  DxcLink,
} from "@/components/dxc/page-kit";
import {
  fetchAdminLicenses,
  fetchSpotDiagnostics,
  fetchSpotMappings,
  licenseStatusLabel,
} from "@/lib/spotplayer";
import {
  configSourceLabel,
  credentialsStatusLabel,
  integrationStatusLabel,
} from "@/lib/status-labels";
import { requireAdminPage } from "@/lib/require-admin";

type SearchParams = Promise<{
  q?: string;
  status?: string;
  page?: string;
  reconcileStatus?: string;
}>;

function statusColor(status: string): "success" | "warning" | "error" | "info" {
  if (status === "SUCCEEDED") return "success";
  if (status === "FAILED") return "error";
  if (status === "PENDING" || status === "QUEUED" || status === "IN_PROGRESS") {
    return "warning";
  }
  return "info";
}

export default async function SpotPlayerPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const principal = await requireAdminPage("/spotplayer");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const [diagnostics, mappings, licenses] = await Promise.all([
    fetchSpotDiagnostics(),
    fetchSpotMappings(),
    fetchAdminLicenses({
      q: sp.q?.trim() || undefined,
      status: sp.status?.trim() || undefined,
      page,
      pageSize: 30,
      reconcileStatus: sp.reconcileStatus?.trim() || undefined,
    }),
  ]);

  return (
    <div>
                {principal.user.role === "OWNER" && diagnostics?.reconciliation ? <article className="admin-panel">
            <h2>بررسی بازپرداخت و دسترسی قدیمی</h2>
            <p>لغو دسترسی در اسپات‌پلیر تأیید نشده است. محدودیت داخلی، محتوای دانلودشده یا کلید قبلی را باطل نمی‌کند.</p>
            <p>نگاشت‌های قدیمی دوره رایگان: {diagnostics.reconciliation.legacyFreeMappings.toLocaleString("fa-IR")}</p>
            <p>لایسنس‌های مربوط به سفارش بازپرداخت‌شده: {diagnostics.reconciliation.total.toLocaleString("fa-IR")}</p>
            {diagnostics.reconciliation.truncated ? <p>۱۰۰ مورد اخیر نمایش داده می‌شود؛ این فهرست کامل نیست.</p> : null}
            <ul className="admin-list">{diagnostics.reconciliation.refundedLicenses.map(row => <li key={row.id}>
              سفارش <code dir="ltr">{row.orderId}</code> · لایسنس <code dir="ltr">{row.id}</code> · شناسه ارائه‌دهنده <code dir="ltr">{row.spotPlayerLicenseId ?? "ثبت نشده"}</code> · وضعیت داخلی {row.status}
            </li>)}</ul>
            <p>پیش از هر اصلاح، سابقه سفارش و شناسه ارائه‌دهنده را بررسی و مدرک تأیید ارائه‌دهنده را نگه‌داری کنید. این گزارش فقط خواندنی است.</p>
          </article> : null}

      <DxcPageHeader
        eyebrow="SpotPlayer"
        title="عملیات اسپات‌پلیر"
        description="پیکربندی، نگاشت دوره و لایسنس‌ها از API."
        actions={
          <DxcLink href="/vod-ops">
            <DxcButton size="sm" variant="outline">
              DX VOD
            </DxcButton>
          </DxcLink>
        }
      />

      {!diagnostics ? (
        <DxcErrorState title="خطا" description="تشخیص SpotPlayer ناموفق بود." />
      ) : (
        <DxcMetricGrid>
          <DxcMetricCard
            label="یکپارچه‌سازی"
            value={integrationStatusLabel(diagnostics.config.integrationStatus)}
          />
          <DxcMetricCard
            label="اعتبارنامه"
            value={credentialsStatusLabel(diagnostics.config.credentialsStatus)}
          />
          <DxcMetricCard
            label="ناموفق"
            value={(diagnostics.counts.failed ?? 0).toLocaleString("fa-IR")}
          />
          <DxcMetricCard
            label="موفق"
            value={(diagnostics.counts.succeeded ?? 0).toLocaleString("fa-IR")}
          />
        </DxcMetricGrid>
      )}

      {diagnostics ? (
        <DxcPanel
          title="پیکربندی"
          description={`منبع: ${configSourceLabel(diagnostics.config.source)}`}
          className="mb-6"
        >
          <p className="text-sm text-gray-600 dark:text-gray-300" dir="ltr">
            API key: {diagnostics.config.apiKeyMasked ?? "—"}
          </p>
        </DxcPanel>
      ) : null}

      <DxcPanel title="نگاشت دوره" className="mb-6">
        {mappings.length === 0 ? (
          <DxcEmptyState title="نگاشتی نیست" />
        ) : (
          <ul className="space-y-2 text-sm">
            {mappings.map((m) => (
              <li key={m.id}>
                {m.course.title} → <code dir="ltr">{m.spotPlayerCourseId}</code>
                {!m.enabled ? " (غیرفعال)" : ""}
              </li>
            ))}
          </ul>
        )}
      </DxcPanel>

      <DxcPanel title="لایسنس‌ها">
        <DxcFilterBar>
          <label className="text-sm">
            <span className="mb-1 block text-gray-500">جستجو</span>
            <input
              name="q"
              defaultValue={sp.q ?? ""}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-900"
            />
          </label>
          <label className="text-sm">
            <span className="mb-1 block text-gray-500">وضعیت</span>
            <select
              name="status"
              defaultValue={sp.status ?? ""}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-900"
            >
              <option value="">همه</option>
              <option value="PENDING">PENDING</option>
              <option value="SUCCEEDED">SUCCEEDED</option>
              <option value="FAILED">FAILED</option>
            </select>
          </label>
        </DxcFilterBar>

        {!licenses ? (
          <DxcErrorState title="خطا" description="فهرست لایسنس ناموفق بود." />
        ) : licenses.items.length === 0 ? (
          <DxcEmptyState title="لایسنسی نیست" />
        ) : (
          <>
            <DxcDataTable
              headers={["دوره", "کاربر", "وضعیت", "تطبیق", "خطا"]}
            >
              {licenses.items.map((lic) => (
                <DxcRow
                  key={lic.id}
                  cells={[
                    lic.course?.title ?? lic.id,
                    lic.user?.displayName ?? lic.user?.username ?? "—",
                    <Badge
                      key="s"
                      variant="light"
                      color={statusColor(lic.status)}
                    >
                      {licenseStatusLabel(lic.status as never)}
                    </Badge>,
                    lic.providerReconcileStatus ?? "—",
                    <span key="e" className="text-xs text-gray-500">
                      {lic.lastError?.slice(0, 60) ?? "—"}
                      {lic.orderId ? (
                        <>
                          {" "}
                          ·{" "}
                          <Link href={`/orders/${lic.orderId}`}>سفارش</Link>
                        </>
                      ) : null}
                    </span>,
                  ]}
                />
              ))}
            </DxcDataTable>
            <p className="mt-4 text-sm text-gray-500">
              صفحه {licenses.page.toLocaleString("fa-IR")} از{" "}
              {licenses.totalPages.toLocaleString("fa-IR")} · retry/reconcile در
              موج بعدی
            </p>
          </>
        )}
      </DxcPanel>
    </div>
  );
}