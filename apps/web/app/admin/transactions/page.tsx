import { requireAdminPage } from "../../../components/admin/require-owner";
import Link from "next/link";
import {
  AdminErrorState,
  AdminEmptyState,
  AdminPageHeader,
  AdminStatusIndicator,
  AdminSurface,
  AdminPageContainer,
} from "../../../components/admin/control/primitives";
import {
  AdminFilterBar,
  AdminPagination,
  AdminDataTable,
  type DataTableColumn,
} from "../../../components/admin/control/data-table";
import {
  fetchAdminTransactions,
  formatDateFa,
  type AdminTransactionListItem,
} from "../../../lib/admin";
import { orderStatusLabel, providerLabel } from "../../../lib/commerce-shared";

function buildHref(params: Record<string, string | undefined>, page: number) {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) qs.set(key, value);
  }
  qs.set("page", String(page));
  const suffix = qs.toString();
  return suffix ? `/admin/transactions?${suffix}` : "/admin/transactions";
}

function txTone(status: string): "ok" | "attention" | "unknown" | "critical" {
  if (status === "VERIFIED") return "ok";
  if (status === "FAILED" || status === "CANCELED") return "critical";
  return "attention";
}

const columns: DataTableColumn<AdminTransactionListItem>[] = [
  {
    id: "id",
    header: "تراکنش",
    cell: (tx) => (
      <div>
        <div className="dxc-table__primary" dir="ltr">
          {tx.id.slice(0, 12)}…
        </div>
        <div className="dxc-table__muted">
          {tx.gatewayRefId ?? tx.gatewayAuthority ?? "—"}
        </div>
      </div>
    ),
  },
  {
    id: "order",
    header: "سفارش",
    cell: (tx) => (
      <div>
        <Link href={`/admin/orders/${tx.orderId}`} className="dxc-table__primary">
          {tx.orderId.slice(0, 10)}…
        </Link>
        <div className="dxc-table__muted">
          {orderStatusLabel(tx.order.status)}
        </div>
      </div>
    ),
  },
  {
    id: "user",
    header: "خریدار",
    cell: (tx) => (
      <div>
        <div>{tx.order.user.displayName}</div>
        <div className="dxc-table__muted">{tx.order.user.email}</div>
      </div>
    ),
  },
  {
    id: "amount",
    header: "مبلغ",
    cell: (tx) => tx.amountLabel,
  },
  {
    id: "provider",
    header: "درگاه",
    cell: (tx) => providerLabel(tx.provider),
  },
  {
    id: "status",
    header: "نتیجه",
    cell: (tx) => (
      <span className="dxc-inline-status">
        <AdminStatusIndicator status={txTone(tx.status)} />
        {tx.status}
      </span>
    ),
  },
  {
    id: "dates",
    header: "زمان",
    cell: (tx) => (
      <div>
        <div>{formatDateFa(tx.createdAt)}</div>
        <div className="dxc-table__muted">
          {tx.verifiedAt ? `تأیید ${formatDateFa(tx.verifiedAt)}` : "بدون verify"}
        </div>
      </div>
    ),
  },
];

export default async function AdminTransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    page?: string;
    pageSize?: string;
    status?: string;
    provider?: string;
    from?: string;
    to?: string;
    sortBy?: string;
    sortDir?: string;
  }>;
}) {
  await requireAdminPage("/admin/transactions");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page || "1") || 1);
  const pageSize = Math.min(100, Math.max(1, Number(sp.pageSize || "20") || 20));
  const sortBy = (
    ["createdAt", "verifiedAt", "amountToman", "status"] as const
  ).includes(sp.sortBy as never)
    ? sp.sortBy!
    : "createdAt";
  const sortDir = sp.sortDir === "asc" ? "asc" : "desc";
  const filterParams = {
    q: sp.q,
    status: sp.status,
    provider: sp.provider,
    from: sp.from,
    to: sp.to,
    sortBy,
    sortDir,
    pageSize: String(pageSize),
  };

  const data = await fetchAdminTransactions({
    q: sp.q,
    page,
    pageSize,
    status: sp.status,
    provider: sp.provider,
    from: sp.from,
    to: sp.to,
    sortBy,
    sortDir,
  });

  return (
    <AdminPageContainer>
      <section className="admin-page" aria-labelledby="admin-tx-heading">
      <AdminPageHeader
        eyebrow="فروش و امور مالی"
        title="مرکز تراکنش‌ها"
        description="PaymentTransaction واقعی با صفحه‌بندی سمت سرور. سکرت درگاه نمایش داده نمی‌شود."
        actions={
          <Link href="/admin/orders" className="dxc-row-actions__btn">
            سفارش‌ها
          </Link>
        }
      />

      <AdminSurface>
        <AdminFilterBar>
          <label>
            <span>جستجو</span>
            <input
              type="search"
              name="q"
              placeholder="شناسه، authority، ref، ایمیل…"
              defaultValue={sp.q ?? ""}
            />
          </label>
          <label>
            <span>وضعیت</span>
            <select name="status" defaultValue={sp.status ?? ""}>
              <option value="">همه</option>
              <option value="CREATED">CREATED</option>
              <option value="REDIRECTED">REDIRECTED</option>
              <option value="CALLBACK_RECEIVED">CALLBACK_RECEIVED</option>
              <option value="VERIFIED">VERIFIED</option>
              <option value="FAILED">FAILED</option>
              <option value="CANCELED">CANCELED</option>
            </select>
          </label>
          <label>
            <span>درگاه</span>
            <select name="provider" defaultValue={sp.provider ?? ""}>
              <option value="">همه</option>
              <option value="ZARINPAL">زرین‌پال</option>
              <option value="AQAYE_PARDAKHT">آقای پرداخت</option>
            </select>
          </label>
          <label>
            <span>از</span>
            <input type="date" name="from" defaultValue={sp.from ?? ""} />
          </label>
          <label>
            <span>تا</span>
            <input type="date" name="to" defaultValue={sp.to ?? ""} />
          </label>
          <label>
            <span>مرتب‌سازی</span>
            <select name="sortBy" defaultValue={sortBy}>
              <option value="createdAt">ایجاد</option>
              <option value="verifiedAt">تأیید</option>
              <option value="amountToman">مبلغ</option>
              <option value="status">وضعیت</option>
            </select>
          </label>
          <label>
            <span>جهت</span>
            <select name="sortDir" defaultValue={sortDir}>
              <option value="desc">نزولی</option>
              <option value="asc">صعودی</option>
            </select>
          </label>
          <input type="hidden" name="pageSize" value={String(pageSize)} />
          <input type="hidden" name="page" value="1" />
          <button type="submit" className="admin-range__submit">
            اعمال
          </button>
        </AdminFilterBar>

        {!data ? (
          <AdminErrorState
            title="دریافت تراکنش‌ها ممکن نشد"
            description="API `/admin/transactions` در دسترس نیست."
          />
        ) : data.items.length === 0 ? (
          <AdminEmptyState
            title="تراکنشی یافت نشد"
            description="فیلتر را تغییر دهید یا سفارش مرتبط را در میزکار سفارش بررسی کنید."
          />
        ) : (
          <>
            <AdminDataTable columns={columns} rows={data.items} />
            <AdminPagination
              page={data.page}
              totalPages={data.totalPages}
              total={data.total}
              buildHref={(p) => buildHref(filterParams, p)}
            />
          </>
        )}
      </AdminSurface>
    </section>
    </AdminPageContainer>
  );
}
