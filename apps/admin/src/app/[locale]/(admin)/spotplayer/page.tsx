import { copy } from "@/i18n/copy";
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
import { getTranslations, getLocale } from "next-intl/server";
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
  const locale = await getLocale();

  const principal = await requireAdminPage("/spotplayer");
  const t = await getTranslations("ops");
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
            <h2>{copy(locale, "m0d298d1e745b")}</h2>
            <p>{copy(locale, "m9b4736a6fd12")}</p>
            <p>{copy(locale, "m354239e285a4")}{diagnostics.reconciliation.legacyFreeMappings.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}</p>
            <p>{copy(locale, "m4c0a446ecab5")}{diagnostics.reconciliation.total.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}</p>
            {diagnostics.reconciliation.truncated ? <p>{copy(locale, "m2ee8b15a0215")}</p> : null}
            <ul className="admin-list">{diagnostics.reconciliation.refundedLicenses.map(row => <li key={row.id}>
              {copy(locale, "mbea6a97262e0")}<code dir="ltr">{row.orderId}</code> {copy(locale, "m6a368ebffe28")}<code dir="ltr">{row.id}</code> {copy(locale, "m121bfdd34c00")}<code dir="ltr">{row.spotPlayerLicenseId ?? copy(locale, "mdc1017382848")}</code> {copy(locale, "mcf9d8f76077e")}{row.status}
            </li>)}</ul>
            <p>{copy(locale, "m58eaabff732c")}</p>
          </article> : null}

      <DxcPageHeader
        eyebrow="SpotPlayer"
        title={t("spotTitle")}
        description={t("spotDescription")}
        actions={
          <DxcLink href="/vod-ops">
            <DxcButton size="sm" variant="outline">
              DX VOD
            </DxcButton>
          </DxcLink>
        }
      />

      {!diagnostics ? (
        <DxcErrorState title={copy(locale, "mb6f51cadc402")} description={copy(locale, "m7d3ddfca04b7")} />
      ) : (
        <DxcMetricGrid>
          <DxcMetricCard
            label={copy(locale, "m8a0b47349a76")}
            value={integrationStatusLabel(locale, diagnostics.config.integrationStatus)}
          />
          <DxcMetricCard
            label={copy(locale, "mf6b22befd576")}
            value={credentialsStatusLabel(locale, diagnostics.config.credentialsStatus)}
          />
          <DxcMetricCard
            label={copy(locale, "mfb873d2e3706")}
            value={(diagnostics.counts.failed ?? 0).toLocaleString(locale === "en" ? "en-US" : "fa-IR")}
          />
          <DxcMetricCard
            label={copy(locale, "mf16db5fdd49c")}
            value={(diagnostics.counts.succeeded ?? 0).toLocaleString(locale === "en" ? "en-US" : "fa-IR")}
          />
        </DxcMetricGrid>
      )}

      {diagnostics ? (
        <DxcPanel
          title={copy(locale, "mc55f641cd48c")}
          description={copy(locale, "mbe1f34ff41ed", { v0: configSourceLabel(locale, diagnostics.config.source) })}
          className="mb-6"
        >
          <p className="text-sm text-gray-600 dark:text-gray-300" dir="ltr">
            API key: {diagnostics.config.apiKeyMasked ?? "—"}
          </p>
        </DxcPanel>
      ) : null}

      <DxcPanel title={copy(locale, "mc9ec9730f2ad")} className="mb-6">
        {mappings.length === 0 ? (
          <DxcEmptyState title={copy(locale, "m59634408eaa0")} />
        ) : (
          <ul className="space-y-2 text-sm">
            {mappings.map((m) => (
              <li key={m.id}>
                {m.course.title} → <code dir="ltr">{m.spotPlayerCourseId}</code>
                {!m.enabled ? copy(locale, "m68b218a576f5") : ""}
              </li>
            ))}
          </ul>
        )}
      </DxcPanel>

      <DxcPanel title={copy(locale, "m2b59fdd57771")}>
        <DxcFilterBar>
          <label className="text-sm">
            <span className="mb-1 block text-gray-500">{copy(locale, "m1fc039e00500")}</span>
            <input
              name="q"
              defaultValue={sp.q ?? ""}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-900"
            />
          </label>
          <label className="text-sm">
            <span className="mb-1 block text-gray-500">{copy(locale, "m55518965c603")}</span>
            <select
              name="status"
              defaultValue={sp.status ?? ""}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 dark:border-gray-700 dark:bg-gray-900"
            >
              <option value="">{copy(locale, "mbf742c5a3d64")}</option>
              <option value="PENDING">PENDING</option>
              <option value="SUCCEEDED">SUCCEEDED</option>
              <option value="FAILED">FAILED</option>
            </select>
          </label>
        </DxcFilterBar>

        {!licenses ? (
          <DxcErrorState title={copy(locale, "mb6f51cadc402")} description={copy(locale, "m9f94267e86e7")} />
        ) : licenses.items.length === 0 ? (
          <DxcEmptyState title={copy(locale, "m45cd5fab70f8")} />
        ) : (
          <>
            <DxcDataTable
              headers={[copy(locale, "m053abf8d2b90"), copy(locale, "m32398f044b55"), copy(locale, "m55518965c603"), copy(locale, "mab5077cc7fed"), copy(locale, "mb6f51cadc402")]}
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
                      {licenseStatusLabel(locale, lic.status as never)}
                    </Badge>,
                    lic.providerReconcileStatus ?? "—",
                    <span key="e" className="text-xs text-gray-500">
                      {lic.lastError?.slice(0, 60) ?? "—"}
                      {lic.orderId ? (
                        <>
                          {" "}
                          ·{" "}
                          <Link href={`/orders/${lic.orderId}`}>{copy(locale, "mbea6a97262e0")}</Link>
                        </>
                      ) : null}
                    </span>,
                  ]}
                />
              ))}
            </DxcDataTable>
            <p className="mt-4 text-sm text-gray-500">
              {copy(locale, "m58210d64d8a1")}{licenses.page.toLocaleString(locale === "en" ? "en-US" : "fa-IR")} {copy(locale, "m9aeccd708e7e")}{" "}
              {licenses.totalPages.toLocaleString(locale === "en" ? "en-US" : "fa-IR")} {copy(locale, "ma834e96cdfe4")}</p>
          </>
        )}
      </DxcPanel>
    </div>
  );
}