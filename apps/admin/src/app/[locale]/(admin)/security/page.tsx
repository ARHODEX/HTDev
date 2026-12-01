import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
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
import { fetchAdminSecurity, formatDateFa } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

function TYPE_LABEL(locale: string): Record<string, string> {
  return {
  SUSPICIOUS_PATH: copy(locale, "m35b0946d1df9"),
  RATE_LIMIT: copy(locale, "m008f52e327bf"),
  UNAUTHORIZED_ADMIN: copy(locale, "md140b5da7efc"),
  AUTH_FAILURE: copy(locale, "mf3436bfc16b7"),
  API_ABUSE: copy(locale, "m3f528e850329"),
};
}

function REASON_LABEL(locale: string): Record<string, string> {
  return {
  invalid_or_expired_otp: copy(locale, "ma8d8fa559c2d"),
};
}

async function EventIpCell({
  ipAddress,
  ipFingerprint,
}: {
  ipAddress: string | null;
  ipFingerprint: string | null;
}) {
  const locale = await getLocale();

  if (ipAddress) {
    return (
      <code
        dir="ltr"
        className="rounded-md bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-800 dark:bg-white/10 dark:text-gray-100"
      >
        {ipAddress}
      </code>
    );
  }
  if (ipFingerprint) {
    return (
      <code
        dir="ltr"
        title={copy(locale, "maa6652aa6e28")}
        className="text-xs text-gray-500 dark:text-gray-400"
      >
        #{ipFingerprint}
      </code>
    );
  }
  return <span className="text-gray-400">—</span>;
}

async function EventDetailCell({
  reason,
  phoneMasked,
  actor,
  userAgent,
  requestId,
}: {
  reason: string | null;
  phoneMasked: string | null;
  actor: string | null;
  userAgent: string | null;
  requestId: string | null;
}) {
  const locale = await getLocale();

  const reasonLabel = reason
    ? (REASON_LABEL(locale)[reason] ?? reason)
    : null;
  const uaShort = userAgent ? userAgent.slice(0, 56) : null;
  const hasAny = reasonLabel || phoneMasked || actor || uaShort || requestId;
  if (!hasAny) return <span className="text-gray-400">—</span>;

  return (
    <div className="max-w-[16rem] space-y-0.5 text-start">
      {reasonLabel ? (
        <p className="text-xs font-medium text-error-600 dark:text-error-400">
          {reasonLabel}
        </p>
      ) : null}
      {phoneMasked ? (
        <p className="text-xs text-gray-600 dark:text-gray-300">
          {copy(locale, "m67aca62e5dad")}{" "}
          <code dir="ltr" className="text-xs">
            {phoneMasked}
          </code>
        </p>
      ) : null}
      {actor ? (
        <p className="text-xs text-gray-600 dark:text-gray-300">
          {copy(locale, "m40a7f0837640")}{actor}
        </p>
      ) : null}
      {uaShort ? (
        <p
          dir="ltr"
          title={userAgent ?? undefined}
          className="truncate text-[11px] text-gray-500 dark:text-gray-400"
        >
          {uaShort}
          {(userAgent?.length ?? 0) > 56 ? "…" : ""}
        </p>
      ) : null}
      {requestId ? (
        <p className="text-[11px] text-gray-400">
          req:{" "}
          <code dir="ltr" className="text-[11px]">
            {requestId}
          </code>
        </p>
      ) : null}
    </div>
  );
}

export default async function SecurityPage() {
  const locale = await getLocale();

  await requireAdminPage("/security");
  const data = await fetchAdminSecurity();

  return (
    <div>
      <DxcPageHeader
        title={copy(locale, "mdd28990c17ac")}
        description={copy(locale, "mc52199172714")}
        actions={
          <Link href="/analytics/realtime" className="text-sm text-brand-500">
            {copy(locale, "m9e9fa1fa67ae")}</Link>
        }
      />

      {!data ? (
        <DxcErrorState title={copy(locale, "mb6f51cadc402")} description={copy(locale, "me13fef558df6")} />
      ) : (
        <>
          <DxcMetricGrid>
            <DxcMetricCard
              label={copy(locale, "m624a35314319", { v0: data.summary.days })}
              value={Object.values(data.summary.counts)
                .reduce((a, b) => a + b, 0)
                .toLocaleString(locale === "en" ? "en-US" : "fa-IR")}
            />
            {Object.entries(data.summary.counts).map(([type, count]) => (
              <DxcMetricCard
                key={type}
                label={TYPE_LABEL(locale)[type] ?? type}
                value={count.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}
              />
            ))}
          </DxcMetricGrid>

          <DxcPanel title={copy(locale, "m1d375c550056")}>
            {data.events.length === 0 ? (
              <DxcEmptyState title={copy(locale, "m86a303462c46")} />
            ) : (
              <DxcDataTable
                headers={[copy(locale, "m0890e940239c"), copy(locale, "md2e35a1f2c99"), "IP", copy(locale, "ma2a1682c8d55"), copy(locale, "m3ed1a4027a9a"), copy(locale, "m5bccf844114d")]}
              >
                {data.events.map((row) => (
                  <DxcRow
                    key={row.id}
                    cells={[
                      formatDateFa(locale, row.createdAt),
                      <DxcStatusChip
                        key="t"
                        status="critical"
                        label={TYPE_LABEL(locale)[row.type] ?? row.type}
                      />,
                      <EventIpCell
                        key="ip"
                        ipAddress={row.ipAddress}
                        ipFingerprint={row.ipFingerprint}
                      />,
                      <code key="p" dir="ltr" className="text-xs">
                        {row.path}
                      </code>,
                      row.method ?? "—",
                      <EventDetailCell
                        key="d"
                        reason={row.reason}
                        phoneMasked={row.phoneMasked}
                        actor={row.actor}
                        userAgent={row.userAgent}
                        requestId={row.requestId}
                      />,
                    ]}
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
