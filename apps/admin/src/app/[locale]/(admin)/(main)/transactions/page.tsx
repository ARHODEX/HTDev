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
      <DxcPageHeader eyebrow="فروش" title="تراکنش‌های درگاه" />
      <DxcPanel>
        <DxcFilterBar>
          <DxcFilterField label="جستجو">
            <Input name="q" defaultValue={sp.q ?? ""} />
          </DxcFilterField>
          <DxcFilterField label="وضعیت">
            <select name="status" defaultValue={sp.status ?? ""} className="h-10 w-full rounded-lg border px-3">
              <option value="">همه</option>
              <option value="VERIFIED">تأییدشده</option>
              <option value="FAILED">ناموفق</option>
              <option value="CANCELED">لغوشده</option>
            </select>
          </DxcFilterField>
          <input type="hidden" name="page" value="1" />
        </DxcFilterBar>
        {!data ? (
          <DxcErrorState title="دریافت تراکنش‌ها ممکن نشد" />
        ) : data.items.length === 0 ? (
          <DxcEmptyState title="تراکنشی یافت نشد" />
        ) : (
          <>
            <DxcDataTable
              headers={[
                "تراکنش",
                "سفارش",
                "خریدار",
                "مبلغ",
                "درگاه",
                "وضعیت",
                "تاریخ",
                "عملیات",
              ]}
            >
              {data.items.map((tx) => (
                <DxcRow
                  key={tx.id}
                  href={`/orders/${tx.orderId}`}
                  cells={[
                    <span key="id" dir="ltr">{tx.id.slice(0, 12)}…</span>,
                    <DxcLink key="o" href={`/orders/${tx.orderId}`}>
                      {orderStatusLabel(tx.order.status)}
                    </DxcLink>,
                    tx.order.user.displayName,
                    formatTomanFa(tx.amountToman),
                    providerLabel(tx.provider),
                    <DxcStatusBadge key="s" status={tx.status} label={tx.status} />,
                    formatDateFa(tx.createdAt),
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