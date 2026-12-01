import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
import {
  DxcDataTable,
  DxcEmptyState,
  DxcErrorState,
  DxcFilterBar,
  DxcFilterField,
  DxcLink,
  DxcPageHeader,
  DxcPagination,
  DxcPanel,
  DxcRow,
  DxcRowActions,
  DxcStatusBadge,
} from "@/components/dxc/page-kit";
import { Input } from "@/components/ui/input";
import { fetchAdminTransactions, formatDateFa, formatTomanFa } from "@/lib/admin";
import { orderStatusLabel, providerLabel } from "@/lib/commerce-shared";
import { buildListHref, parsePage, parsePageSize } from "@/lib/list-params";
import { requireAdminPage } from "@/lib/require-admin";

export default async function TransactionsPage({
  searchParams,
}: { searchParams: Promise<Record<string, string | undefined>> }) {
  const locale = await getLocale();

  await requireAdminPage("/transactions");
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const pageSize = parsePageSize(sp.pageSize, 20);
  const filterParams = { ...sp, pageSize: String(pageSize) };
  const data = await fetchAdminTransactions({
    q: sp.q,
    page,
    pageSize,
    status: sp.status,
    provider: sp.provider,
    from: sp.from,
    to: sp.to,
  });

  return (
    <>
      <DxcPageHeader eyebrow={copy(locale, "m2d4aba452b6e")} title={copy(locale, "mdc83e72d8c64")} />
      <DxcPanel>
        <DxcFilterBar>
          <DxcFilterField label={copy(locale, "m1fc039e00500")}>
            <Input name="q" defaultValue={sp.q ?? ""} />
          </DxcFilterField>
          <DxcFilterField label={copy(locale, "m55518965c603")}>
            <select name="status" defaultValue={sp.status ?? ""} className="h-10 w-full rounded-lg border px-3">
              <option value="">{copy(locale, "mbf742c5a3d64")}</option>
              <option value="VERIFIED">{copy(locale, "m2838d25139d1")}</option>
              <option value="FAILED">{copy(locale, "mfb873d2e3706")}</option>
              <option value="CANCELED">{copy(locale, "m57ab5550d820")}</option>
            </select>
          </DxcFilterField>
          <input type="hidden" name="page" value="1" />
        </DxcFilterBar>
        {!data ? (
          <DxcErrorState title={copy(locale, "m3e4600684924")} />
        ) : data.items.length === 0 ? (
          <DxcEmptyState title={copy(locale, "ma52a6a3e73c8")} />
        ) : (
          <>
            <DxcDataTable
              headers={[
                copy(locale, "mc92c9baf9100"),
                copy(locale, "mbea6a97262e0"),
                copy(locale, "m14db4d6ff50c"),
                copy(locale, "mf5668e5b2c4a"),
                copy(locale, "md15becdd50ce"),
                copy(locale, "m55518965c603"),
                copy(locale, "m217c84913e05"),
                copy(locale, "m8d1cc546f412"),
              ]}
            >
              {data.items.map((tx) => (
                <DxcRow
                  key={tx.id}
                  href={`/orders/${tx.orderId}`}
                  cells={[
                    <span key="id" dir="ltr">{tx.id.slice(0, 12)}…</span>,
                    <DxcLink key="o" href={`/orders/${tx.orderId}`}>
                      {orderStatusLabel(locale, tx.order.status)}
                    </DxcLink>,
                    tx.order.user.displayName,
                    formatTomanFa(locale, tx.amountToman),
                    providerLabel(locale, tx.provider),
                    <DxcStatusBadge key="s" status={tx.status} label={tx.status} />,
                    formatDateFa(locale, tx.createdAt),
                  ]}
                  actions={
                    <DxcRowActions editHref={`/orders/${tx.orderId}`} />
                  }
                />
              ))}
            </DxcDataTable>
            <DxcPagination
              page={data.page}
              totalPages={data.totalPages}
              total={data.total}
              buildHref={(p) => buildListHref("/transactions", filterParams, p)}
            />
          </>
        )}
      </DxcPanel>
    </>
  );
}