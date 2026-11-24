import { requireAdminPage } from "../../../components/admin/require-owner";
import Link from "next/link";
import { OrdersOperationsTable } from "../../../components/admin/orders-operations";
import {
  AdminErrorState,
  AdminPageHeader,
  AdminSurface,
  AdminPageContainer,
  AdminStatusTabs,
} from "../../../components/admin/control/primitives";
import {
  AdminFilterBar,
  AdminPagination,
} from "../../../components/admin/control/data-table";
import { fetchAdminOrders } from "../../../lib/admin";

function buildOrdersHref(
  params: Record<string, string | undefined>,
  page: number,
) {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) qs.set(key, value);
  }
  qs.set("page", String(page));
  const suffix = qs.toString();
  return suffix ? `/admin/orders?${suffix}` : "/admin/orders";
}

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    page?: string;
    pageSize?: string;
    status?: string;
    licenseStatus?: string;
    paymentProvider?: string;
    from?: string;
    to?: string;
    sortBy?: string;
    sortDir?: string;
  }>;
}) {
  await requireAdminPage("/admin/orders");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page || "1") || 1);
  const pageSize = Math.min(100, Math.max(1, Number(sp.pageSize || "20") || 20));
  const sortBy = (
    ["createdAt", "paidAt", "amountToman", "status"] as const
  ).includes(sp.sortBy as never)
    ? (sp.sortBy as "createdAt" | "paidAt" | "amountToman" | "status")
    : "createdAt";
  const sortDir = sp.sortDir === "asc" ? "asc" : "desc";

  const filterParams = {
    q: sp.q,
    status: sp.status,
    licenseStatus: sp.licenseStatus,
    paymentProvider: sp.paymentProvider,
    from: sp.from,
    to: sp.to,
    sortBy,
    sortDir,
    pageSize: String(pageSize),
  };

  const data = await fetchAdminOrders({
    q: sp.q,
    page,
    pageSize,
    status: sp.status,
    licenseStatus: sp.licenseStatus,
    paymentProvider: sp.paymentProvider,
    from: sp.from,
    to: sp.to,
    sortBy,
    sortDir,
  });

  return (
    <AdminPageContainer>
      <section className="admin-page" aria-labelledby="admin-orders-heading">
      <AdminPageHeader
        eyebrow="بازرگانی"
        title="سفارش‌ها"
        description="جدول عملیاتی با فیلتر و صفحه‌بندی سمت سرور. وضعیت سفارش از تأیید مالی درگاه و تطبیق اسپات‌پلیر جدا است."
        actions={
          <>
            <Link href="/admin/transactions" className="dxc-row-actions__btn">
              تراکنش‌ها
            </Link>
            <Link href="/admin/settlements" className="dxc-row-actions__btn">
              تسویه‌ها
            </Link>
          </>
        }
      />

      <AdminStatusTabs
        items={[
          {
            href: "/admin/orders",
            label: "همه",
            active: !sp.status,
          },
          {
            href: "/admin/orders?status=PAID",
            label: "پرداخت‌شده",
            active: sp.status === "PAID",
          },
          {
            href: "/admin/orders?status=PENDING",
            label: "در انتظار",
            active: sp.status === "PENDING",
          },
          {
            href: "/admin/orders?status=AWAITING_GATEWAY",
            label: "درگاه",
            active: sp.status === "AWAITING_GATEWAY",
          },
          {
            href: "/admin/orders?status=REFUNDED",
            label: "بازپرداخت",
            active: sp.status === "REFUNDED",
          },
          {
            href: "/admin/orders?status=FAILED",
            label: "ناموفق",
            active: sp.status === "FAILED",
          },
        ]}
      />

      <AdminSurface className="dxc-orders-panel">
        <AdminFilterBar>
          <label>
            <span>جستجو</span>
            <input
              type="search"
              name="q"
              placeholder="ایمیل، کاربر، دوره، شناسه…"
              defaultValue={sp.q ?? ""}
            />
          </label>
          <label>
            <span>وضعیت سفارش</span>
            <select name="status" defaultValue={sp.status ?? ""}>
              <option value="">همه</option>
              <option value="PAID">پرداخت‌شده</option>
              <option value="PENDING">در انتظار</option>
              <option value="AWAITING_GATEWAY">در انتظار پرداخت</option>
              <option value="FAILED">ناموفق</option>
              <option value="REFUNDED">بازپرداخت (ادمین)</option>
              <option value="CANCELED">لغوشده</option>
            </select>
          </label>
          <label>
            <span>صدور لایسنس</span>
            <select
              name="licenseStatus"
              defaultValue={sp.licenseStatus ?? ""}
            >
              <option value="">همه</option>
              <option value="QUEUED">در صف</option>
              <option value="IN_PROGRESS">در حال صدور</option>
              <option value="SUCCEEDED">تاییدشده</option>
              <option value="PENDING">در انتظار</option>
              <option value="FAILED">ناموفق</option>
            </select>
          </label>
          <label>
            <span>درگاه</span>
            <select
              name="paymentProvider"
              defaultValue={sp.paymentProvider ?? ""}
            >
              <option value="">همه</option>
              <option value="ZARINPAL">زرین‌پال</option>
              <option value="AQAYE_PARDAKHT">آقای پرداخت</option>
            </select>
          </label>
          <label>
            <span>از تاریخ</span>
            <input type="date" name="from" defaultValue={sp.from ?? ""} />
          </label>
          <label>
            <span>تا تاریخ</span>
            <input type="date" name="to" defaultValue={sp.to ?? ""} />
          </label>
          <label>
            <span>مرتب‌سازی</span>
            <select name="sortBy" defaultValue={sortBy}>
              <option value="createdAt">ایجاد</option>
              <option value="paidAt">پرداخت</option>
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
            اعمال فیلتر
          </button>
          {(sp.q ||
            sp.status ||
            sp.licenseStatus ||
            sp.paymentProvider ||
            sp.from ||
            sp.to ||
            sp.sortBy ||
            sp.sortDir) && (
            <Link href="/admin/orders" className="dxc-row-actions__btn">
              پاک‌سازی
            </Link>
          )}
        </AdminFilterBar>

        {!data ? (
          <AdminErrorState
            title="دریافت سفارش‌ها ممکن نشد"
            description="API `/admin/orders` پاسخ نداد. نشست OWNER یا سرویس API را بررسی کنید."
          />
        ) : (
          <>
            <OrdersOperationsTable items={data.items} />
            <AdminPagination
              page={data.page}
              totalPages={data.totalPages}
              total={data.total}
              buildHref={(p) => buildOrdersHref(filterParams, p)}
            />
          </>
        )}
      </AdminSurface>
    </section>
    </AdminPageContainer>
  );
}
