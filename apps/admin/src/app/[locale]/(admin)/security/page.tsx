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

const TYPE_LABEL: Record<string, string> = {
  SUSPICIOUS_PATH: "مسیر مشکوک",
  RATE_LIMIT: "محدودیت نرخ",
  UNAUTHORIZED_ADMIN: "دسترسی ادمین رد شد",
  AUTH_FAILURE: "شکست احراز هویت",
  API_ABUSE: "سوءاستفاده API",
};

const REASON_LABEL: Record<string, string> = {
  invalid_or_expired_otp: "OTP نامعتبر یا منقضی",
};

function EventIpCell({
  ipAddress,
  ipFingerprint,
}: {
  ipAddress: string | null;
  ipFingerprint: string | null;
}) {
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
        title="اثرانگشت هش‌شدهٔ IP (رویداد قدیمی بدون IP خام)"
        className="text-xs text-gray-500 dark:text-gray-400"
      >
        #{ipFingerprint}
      </code>
    );
  }
  return <span className="text-gray-400">—</span>;
}

function EventDetailCell({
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
  const reasonLabel = reason
    ? (REASON_LABEL[reason] ?? reason)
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
          تلفن:{" "}
          <code dir="ltr" className="text-xs">
            {phoneMasked}
          </code>
        </p>
      ) : null}
      {actor ? (
        <p className="text-xs text-gray-600 dark:text-gray-300">
          عامل: {actor}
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
  await requireAdminPage("/security");
  const data = await fetchAdminSecurity();

  return (
    <div>
      <DxcPageHeader
        title="مرکز امنیت"
        description="خلاصه و رویدادهای اخیر از `/admin/security/*` — شامل IP و جزئیات احراز هویت."
        actions={
          <Link href="/analytics/realtime" className="text-sm text-brand-500">
            فعالیت لحظه‌ای
          </Link>
        }
      />

      {!data ? (
        <DxcErrorState title="خطا" description="دریافت دادهٔ امنیت ممکن نشد." />
      ) : (
        <>
          <DxcMetricGrid>
            <DxcMetricCard
              label={`پنجره (${data.summary.days} روز)`}
              value={Object.values(data.summary.counts)
                .reduce((a, b) => a + b, 0)
                .toLocaleString("fa-IR")}
            />
            {Object.entries(data.summary.counts).map(([type, count]) => (
              <DxcMetricCard
                key={type}
                label={TYPE_LABEL[type] ?? type}
                value={count.toLocaleString("fa-IR")}
              />
            ))}
          </DxcMetricGrid>

          <DxcPanel title="رویدادهای اخیر">
            {data.events.length === 0 ? (
              <DxcEmptyState title="رویدادی نیست" />
            ) : (
              <DxcDataTable
                headers={["زمان", "نوع", "IP", "مسیر", "متد", "جزئیات"]}
              >
                {data.events.map((row) => (
                  <DxcRow
                    key={row.id}
                    cells={[
                      formatDateFa(row.createdAt),
                      <DxcStatusChip
                        key="t"
                        status="critical"
                        label={TYPE_LABEL[row.type] ?? row.type}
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
