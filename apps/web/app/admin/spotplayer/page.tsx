import { requireAdminPage } from "../../../components/admin/require-owner";
import Link from "next/link";
import { SpotPlayerAdminForm } from "../../../components/spotplayer-admin-form";
import { SpotPlayerLicenseRetryButton } from "../../../components/admin/spotplayer-license-retry-button";
import { SpotPlayerReconcileForm } from "../../../components/admin/spotplayer-reconcile-form";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminKpiStat,
  AdminPageHeader,
  AdminSectionHeader,
  AdminStatusIndicator,
  AdminSurface,
  AdminPageContainer,
} from "../../../components/admin/control/primitives";
import {
  AdminDataTable,
  AdminFilterBar,
  AdminPagination,
  type DataTableColumn,
} from "../../../components/admin/control/data-table";
import {
  fetchAdminLicenses,
  fetchSpotDiagnostics,
  fetchSpotMappings,
  licenseStatusLabel,
  type AdminSpotLicense,
} from "../../../lib/spotplayer";
import {
  configSourceLabel,
  credentialsStatusLabel,
  integrationStatusLabel,
} from "../../../lib/status-labels";
import { formatDateFa } from "../../../lib/admin";

type SearchParams = Promise<{
  q?: string;
  status?: string;
  page?: string;
  reconcileStatus?: string;
}>;

function buildHref(
  params: Record<string, string | undefined>,
  page: number,
) {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) qs.set(key, value);
  }
  qs.set("page", String(page));
  return `/admin/spotplayer?${qs.toString()}`;
}

function statusTone(
  status: string,
): "ok" | "attention" | "critical" | "unknown" | "unavailable" {
  switch (status) {
    case "SUCCEEDED":
      return "ok";
    case "FAILED":
      return "critical";
    case "PENDING":
    case "QUEUED":
    case "IN_PROGRESS":
      return "attention";
    default:
      return "unknown";
  }
}

export default async function AdminSpotPlayerPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireAdminPage("/admin/spotplayer");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const status = sp.status?.trim() || undefined;
  const q = sp.q?.trim() || undefined;
  const reconcileStatus = sp.reconcileStatus?.trim() || undefined;

  const [diagnostics, mappings, licenses] = await Promise.all([
    fetchSpotDiagnostics(),
    fetchSpotMappings(),
    fetchAdminLicenses({ q, status, page, pageSize: 30, reconcileStatus }),
  ]);

  const columns: DataTableColumn<AdminSpotLicense>[] = [
    {
      id: "course",
      header: "دوره / مشتری",
      cell: (lic) => (
        <div>
          <div className="dxc-table__primary">
            {lic.course?.title ?? lic.id}
          </div>
          <div className="dxc-table__muted">
            {lic.user?.displayName ?? lic.user?.username ?? "—"}
            {lic.orderId ? (
              <>
                {" "}
                ·{" "}
                <Link href={`/admin/orders/${lic.orderId}`}>سفارش</Link>
              </>
            ) : null}
          </div>
        </div>
      ),
    },
    {
      id: "status",
      header: "صدور",
      cell: (lic) => (
        <AdminStatusIndicator
          status={statusTone(lic.status)}
          label={licenseStatusLabel(lic.status as never)}
        />
      ),
    },
    {
      id: "reconcile",
      header: "تطبیق ارائه‌دهنده",
      cell: (lic) => (
        <div>
          <AdminStatusIndicator
            status={
              lic.providerReconcileStatus === "PROVIDER_REVOKE_CONFIRMED" ||
              lic.providerReconcileStatus === "PROVIDER_REVOKE_MANUAL_VERIFIED"
                ? "ok"
                : lic.providerReconcileStatus === "PROVIDER_REVOKE_REQUIRED" ||
                    lic.providerReconcileStatus === "PROVIDER_REVOKE_PENDING" ||
                    lic.providerReconcileStatus === "PROVIDER_REVOKE_FAILED"
                  ? "attention"
                  : "unavailable"
            }
            label={lic.providerReconcileStatus ?? "NOT_REQUIRED"}
          />
          {lic.localRevokedAt ? (
            <div className="dxc-table__muted">
              لغو محلی: {formatDateFa(lic.localRevokedAt)}
            </div>
          ) : null}
        </div>
      ),
    },
    {
      id: "error",
      header: "خطا / تلاش",
      cell: (lic) => (
        <div className="dxc-table__muted">
          {lic.lastError ?? "—"}
          <div>
            تلاش: {(lic.attemptCount ?? 0).toLocaleString("fa-IR")}
            {lic.licenseKeyMasked ? ` · ${lic.licenseKeyMasked}` : ""}
          </div>
        </div>
      ),
    },
    {
      id: "actions",
      header: "عملیات",
      cell: (lic) => (
        <div className="dxc-row-actions">
          {lic.status === "FAILED" ||
          lic.status === "PENDING" ||
          lic.status === "QUEUED" ? (
            <SpotPlayerLicenseRetryButton licenseId={lic.id} />
          ) : null}
          {lic.localRevokedAt &&
          lic.providerReconcileStatus !== "PROVIDER_REVOKE_CONFIRMED" &&
          lic.providerReconcileStatus !==
            "PROVIDER_REVOKE_MANUAL_VERIFIED" ? (
            <SpotPlayerReconcileForm licenseId={lic.id} />
          ) : null}
          {lic.user?.id ? (
            <Link
              href={`/admin/customers/${lic.user.id}`}
              className="dxc-row-actions__btn"
            >
              مشتری
            </Link>
          ) : null}
        </div>
      ),
    },
  ];

  const filterParams = {
    q,
    status,
    reconcileStatus,
  };

  return (
    <AdminPageContainer>
      <section className="admin-page" aria-labelledby="admin-sp-heading">
      <AdminPageHeader
        eyebrow="ویدیو · SpotPlayer · Wave 7"
        title="مرکز عملیات اسپات‌پلیر"
        description="پیکربندی، نگاشت دوره، موجودی لایسنس و تطبیق دستی لغو ارائه‌دهنده پس از Wave A. لغو خودکار سمت SpotPlayer ادعا نمی‌شود."
        actions={
          <>
            <Link href="/admin/vod-ops" className="dxc-row-actions__btn">
              DX VOD
            </Link>
            <Link href="/admin/vod-migration" className="dxc-row-actions__btn">
              مهاجرت
            </Link>
          </>
        }
      />

      {!diagnostics ? (
        <AdminErrorState
          title="خطا"
          description="خواندن تشخیص SpotPlayer ممکن نشد."
        />
      ) : (
        <>
          <div className="dxc-kpi-grid" style={{ marginBottom: "1rem" }}>
            <AdminKpiStat
              label="یکپارچه‌سازی"
              value={integrationStatusLabel(
                diagnostics.config.integrationStatus,
              )}
              tone={
                diagnostics.config.integrationStatus === "IMPLEMENTED"
                  ? "success"
                  : "warning"
              }
            />
            <AdminKpiStat
              label="اعتبارنامه"
              value={credentialsStatusLabel(
                diagnostics.config.credentialsStatus,
              )}
            />
            <AdminKpiStat
              label="ناموفق"
              value={(diagnostics.counts.failed ?? 0).toLocaleString("fa-IR")}
              tone="danger"
            />
            <AdminKpiStat
              label="موفق"
              value={(diagnostics.counts.succeeded ?? 0).toLocaleString("fa-IR")}
              tone="success"
            />
          </div>

          <AdminSurface className="dxc-orders-panel">
            <AdminSectionHeader
              title="پیکربندی"
              description={`منبع: ${configSourceLabel(diagnostics.config.source)}${
                diagnostics.config.apiKeyMasked
                  ? ` · ${diagnostics.config.apiKeyMasked}`
                  : " · بدون کلید"
              }`}
            />
            <SpotPlayerAdminForm initial={diagnostics.config} />
          </AdminSurface>

          <AdminSurface className="dxc-orders-panel">
            <AdminSectionHeader title="نگاشت دوره" />
            {mappings.length === 0 ? (
              <AdminEmptyState
                title="نگاشتی نیست"
                description="هنوز دوره به شناسه SpotPlayer نگاشت نشده."
              />
            ) : (
              <ul className="dxc-page-desc">
                {mappings.map((m) => (
                  <li key={m.id}>
                    {m.course.title} → <code dir="ltr">{m.spotPlayerCourseId}</code>
                    {m.enabled ? "" : " (غیرفعال)"}
                  </li>
                ))}
              </ul>
            )}
          </AdminSurface>
        </>
      )}

      <AdminSurface className="dxc-orders-panel">
        <AdminSectionHeader
          title="موجودی لایسنس"
          description="کلید کامل لایسنس در فهرست ادمین نمایش داده نمی‌شود. فقط ماسک."
        />
        <AdminFilterBar>
          <label>
            <span>جستجو</span>
            <input
              type="search"
              name="q"
              defaultValue={q ?? ""}
              placeholder="کاربر، دوره، سفارش…"
            />
          </label>
          <label>
            <span>وضعیت صدور</span>
            <select name="status" defaultValue={status ?? ""}>
              <option value="">همه</option>
              <option value="PENDING">PENDING</option>
              <option value="QUEUED">QUEUED</option>
              <option value="IN_PROGRESS">IN_PROGRESS</option>
              <option value="SUCCEEDED">SUCCEEDED</option>
              <option value="FAILED">FAILED</option>
            </select>
          </label>
          <label>
            <span>تطبیق ارائه‌دهنده</span>
            <select
              name="reconcileStatus"
              defaultValue={reconcileStatus ?? ""}
            >
              <option value="">همه</option>
              <option value="NOT_REQUIRED">NOT_REQUIRED</option>
              <option value="PROVIDER_REVOKE_REQUIRED">
                PROVIDER_REVOKE_REQUIRED
              </option>
              <option value="PROVIDER_REVOKE_PENDING">
                PROVIDER_REVOKE_PENDING
              </option>
              <option value="PROVIDER_REVOKE_FAILED">
                PROVIDER_REVOKE_FAILED
              </option>
              <option value="PROVIDER_REVOKE_CONFIRMED">
                PROVIDER_REVOKE_CONFIRMED
              </option>
              <option value="PROVIDER_REVOKE_MANUAL_VERIFIED">
                PROVIDER_REVOKE_MANUAL_VERIFIED
              </option>
            </select>
          </label>
          <button type="submit">اعمال</button>
        </AdminFilterBar>

        {!licenses ? (
          <AdminErrorState
            title="خطا"
            description="فهرست لایسنس از API دریافت نشد."
          />
        ) : (
          <>
            <AdminDataTable
              columns={columns}
              rows={licenses.items}
              caption="لایسنس‌های SpotPlayer"
              empty={
                <AdminEmptyState
                  title="لایسنسی نیست"
                  description="با فیلتر فعلی نتیجه‌ای نیست."
                />
              }
            />
            <AdminPagination
              page={licenses.page}
              totalPages={licenses.totalPages}
              total={licenses.total}
              buildHref={(p) => buildHref(filterParams, p)}
            />
          </>
        )}
      </AdminSurface>
    </section>
    </AdminPageContainer>
  );
}
