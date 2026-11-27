import { DxcPagination } from "@/components/dxc/pagination";
import {
  DxcDataTable,
  DxcEmptyState,
  DxcErrorState,
  DxcFilterBar,
  DxcPageHeader,
  DxcRow,
} from "@/components/dxc/page-kit";
import { Input } from "@/components/ui/input";
import { Link } from "@/i18n/navigation";
import { fetchAdminActivity, fetchOperationalDiagnostics, formatDateFa } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

type SearchParams = Promise<{
  q?: string;
  page?: string;
  entityType?: string;
  action?: string;
}>;

function buildHref(params: Record<string, string | undefined>, page: number) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v) qs.set(k, v);
  }
  qs.set("page", String(page));
  return `/activity?${qs.toString()}`;
}

export default async function ActivityPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const principal = await requireAdminPage("/activity");
  const diagnostics = principal.user.role === "OWNER" ? await fetchOperationalDiagnostics() : null;
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page ?? "1") || 1);
  const data = await fetchAdminActivity({
    q: sp.q,
    page,
    pageSize: 25,
    entityType: sp.entityType,
    action: sp.action,
  });

  const filterParams = {
    q: sp.q,
    entityType: sp.entityType,
    action: sp.action,
  };

  return (
    <div>
      <DxcPageHeader
        title="گزارش فعالیت"
        description="ممیزی اقدامات staff و owner از API."
      />
      {principal.user.role === "OWNER" && <>
      {!diagnostics ? <p role="status">کامل بودن گزارش قابل تأیید نیست.</p> : <p role="status">
        این گزارش شامل رویدادهای ثبت‌شده است؛ نبودن رویداد به‌معنای نبودن خطا نیست. شمارنده‌ها مربوط به همین فرایند API هستند و پس از راه‌اندازی مجدد از نو شروع می‌شوند.
        {diagnostics.telemetry.persistenceFailures > 0 ? ` ثبت ${diagnostics.telemetry.persistenceFailures.toLocaleString("fa-IR")} رویداد ناموفق بوده است؛ لاگ فرایند را با شناسه پیگیری بررسی کنید.` : ""}
        {!diagnostics.trustedEdgeConfigured ? " هویت پراکسی تنظیم نشده است؛ محدودیت درخواست بر اساس اتصال داخلی اعمال می‌شود." : ""}
      </p>}
      {diagnostics?.payments ? <details>
        <summary>بررسی سفارش‌های پرداخت و فعال‌سازی (حداکثر {diagnostics.payments.limit} سفارش)</summary>
        <p>این فهرست فقط برای بررسی است؛ نتیجه نامشخص، مجوز پرداخت دوباره یا صدور مجدد دسترسی نیست.</p>
        <ul>{diagnostics.payments.rows.map(row => <li key={row.orderId}>
          <Link href={`/orders/${encodeURIComponent(row.orderId)}`}><code dir="ltr">{row.orderId}</code></Link>{" · "}
          {({ PAYMENT_CONFIRMED: "پرداخت تأییدشده", PAYMENT_CONFIRMED_ACTIVATION_PENDING: "پرداخت تأییدشده؛ دسترسی نیازمند بررسی", KNOWN_AUTHORITY_PENDING_VERIFICATION: "شناسه درگاه موجود؛ نتیجه نیازمند بررسی", INITIATION_OUTCOME_UNKNOWN: "نتیجه ایجاد پرداخت نامشخص؛ نیازمند تطبیق با درگاه" } as Record<string,string>)[row.state] ?? "نیازمند بررسی"}
        </li>)}</ul>
      </details> : null}
      </>}
      <DxcFilterBar>
        <Input name="q" placeholder="جستجو" defaultValue={sp.q ?? ""} />
        <Input
          name="entityType"
          placeholder="entityType"
          defaultValue={sp.entityType ?? ""}
        />
        <Input name="action" placeholder="action" defaultValue={sp.action ?? ""} />
      </DxcFilterBar>

      {!data ? (
        <DxcErrorState title="خطا" description="دریافت فعالیت ممکن نشد." />
      ) : data.items.length === 0 ? (
        <DxcEmptyState title="رکوردی نیست" />
      ) : (
        <>
          <DxcDataTable headers={["زمان", "اقدام", "خلاصه", "بازیگر"]}>
            {data.items.map((row) => (
              <DxcRow
                key={row.id}
                cells={[
                  formatDateFa(row.createdAt),
                  <code key="a" className="text-xs" dir="ltr">
                    {row.action}
                  </code>,
                  row.summary,
                  row.actor ? (
                    <Link
                      key="u"
                      href={`/customers/${row.actor.id}`}
                      className="text-brand-500"
                    >
                      {row.actor.displayName}
                    </Link>
                  ) : (
                    "سیستم"
                  ),
                ]}
              />
            ))}
          </DxcDataTable>
          <DxcPagination
            page={data.page}
            totalPages={data.totalPages}
            buildHref={(p) => buildHref(filterParams, p)}
          />
        </>
      )}
    </div>
  );
}