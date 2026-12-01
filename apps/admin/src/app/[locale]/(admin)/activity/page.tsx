import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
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
  const locale = await getLocale();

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
        title={copy(locale, "m59ff68675b4d")}
        description={copy(locale, "m45d6ee3f20dc")}
      />
      {principal.user.role === "OWNER" && <>
      {!diagnostics ? <p role="status">{copy(locale, "m00e85977e465")}</p> : <p role="status">
        {copy(locale, "mcc4cda25a6bb")}{diagnostics.telemetry.persistenceFailures > 0 ? copy(locale, "m428ae3def946", { v0: diagnostics.telemetry.persistenceFailures.toLocaleString(locale === "en" ? "en-US" : "fa-IR") }) : ""}
        {!diagnostics.trustedEdgeConfigured ? copy(locale, "m418433f57791") : ""}
      </p>}
      {diagnostics?.payments ? <details>
        <summary>{copy(locale, "m886fd4c1df73")}{diagnostics.payments.limit} {copy(locale, "m27df2c3d0bf5")}</summary>
        <p>{copy(locale, "mce90ce489c10")}</p>
        <ul>{diagnostics.payments.rows.map(row => <li key={row.orderId}>
          <Link href={`/orders/${encodeURIComponent(row.orderId)}`}><code dir="ltr">{row.orderId}</code></Link>{" · "}
          {({ PAYMENT_CONFIRMED: copy(locale, "m0596ff839f09"), PAYMENT_CONFIRMED_ACTIVATION_PENDING: copy(locale, "m9abba7c066be"), KNOWN_AUTHORITY_PENDING_VERIFICATION: copy(locale, "me7e7c2591489"), INITIATION_OUTCOME_UNKNOWN: copy(locale, "m14e5f7b6a734") } as Record<string,string>)[row.state] ?? copy(locale, "m9743842bcfb6")}
        </li>)}</ul>
      </details> : null}
      </>}
      <DxcFilterBar>
        <Input name="q" placeholder={copy(locale, "m1fc039e00500")} defaultValue={sp.q ?? ""} />
        <Input
          name="entityType"
          placeholder="entityType"
          defaultValue={sp.entityType ?? ""}
        />
        <Input name="action" placeholder="action" defaultValue={sp.action ?? ""} />
      </DxcFilterBar>

      {!data ? (
        <DxcErrorState title={copy(locale, "mb6f51cadc402")} description={copy(locale, "md814ce0ebd2c")} />
      ) : data.items.length === 0 ? (
        <DxcEmptyState title={copy(locale, "m2c437bec3ab7")} />
      ) : (
        <>
          <DxcDataTable headers={[copy(locale, "m0890e940239c"), copy(locale, "m201d3738e41a"), copy(locale, "m133bc3507ca3"), copy(locale, "m5d89f8d1df16")]}>
            {data.items.map((row) => (
              <DxcRow
                key={row.id}
                cells={[
                  formatDateFa(locale, row.createdAt),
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
                    copy(locale, "m483ec0ff5bc1")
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