import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
import { RealtimeRefresh } from "@/components/dxc/realtime-refresh";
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
import { Link } from "@/i18n/navigation";
import { fetchAdminRealtime, formatDateFa } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

export const dynamic = "force-dynamic";

export default async function RealtimeAnalyticsPage() {
  const locale = await getLocale();

  await requireAdminPage("/analytics/realtime");
  const data = await fetchAdminRealtime();
  const generatedAt = new Date().toISOString();

  return (
    <div>
      <DxcPageHeader
        eyebrow={copy(locale, "mc04f6e130665")}
        title={copy(locale, "m9e9fa1fa67ae")}
        description={data?.definition ?? copy(locale, "m57483295e6e5")}
        actions={<RealtimeRefresh />}
      />

      {!data ? (
        <DxcErrorState title={copy(locale, "mb6f51cadc402")} description={copy(locale, "mdcbe4945773c")} />
      ) : (
        <>
          <DxcMetricGrid>
            <DxcMetricCard
              label={copy(locale, "m37d9af2ace1f")}
              value={data.activeSessions.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}
            />
            <DxcMetricCard
              label={copy(locale, "m72c4d4a4c28b")}
              value={data.onlineWindowSeconds}
            />
            <DxcMetricCard label={copy(locale, "m7c29d32f2ce4")} value={formatDateFa(locale, generatedAt)} />
          </DxcMetricGrid>

          <DxcPanel title={copy(locale, "m4d86cf9a336a")}>
            {data.items.length === 0 ? (
              <DxcEmptyState title={copy(locale, "m5c30c31ec81b")} />
            ) : (
              <DxcDataTable
                headers={[
                  copy(locale, "m32398f044b55"),
                  copy(locale, "ma2a1682c8d55"),
                  copy(locale, "m7df5687d4c50"),
                  copy(locale, "me659c15702a9"),
                ]}
              >
                {data.items.map((s) => (
                  <DxcRow
                    key={s.sessionId}
                    cells={[
                      s.authenticated
                        ? s.userLabel || s.username || s.userId
                        : copy(locale, "m5803bb9bd7cc"),
                      s.currentPath ?? s.firstPath ?? "—",
                      s.deviceCategory ?? "—",
                      formatDateFa(locale, s.lastSeenAt),
                    ]}
                  />
                ))}
              </DxcDataTable>
            )}
          </DxcPanel>

          <p className="mt-4 text-sm text-gray-500">
            <Link href="/analytics/traffic" className="text-brand-500">
              {copy(locale, "m3b957883537a")}</Link>
          </p>
        </>
      )}
    </div>
  );
}