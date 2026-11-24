import { requireAdminPage } from "../../../components/admin/require-owner";
import Link from "next/link";
import { CustomersExportButton } from "../../../components/admin/customers-export-button";
import { Notice } from "@zharfa/ui";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminPageHeader,
  AdminStatusIndicator,
  AdminSurface,
} from "../../../components/admin/control/primitives";
import {
  AdminDataTable,
  AdminFilterBar,
  AdminPagination,
  type DataTableColumn,
} from "../../../components/admin/control/data-table";
import {
  fetchAdminCustomers,
  formatDateFa,
  formatTomanFa,
  type AdminCustomerListItem,
} from "../../../lib/admin";

function buildHref(
  params: Record<string, string | undefined>,
  page: number,
) {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) qs.set(key, value);
  }
  qs.set("page", String(page));
  const suffix = qs.toString();
  return suffix ? `/admin/customers?${suffix}` : "/admin/customers";
}

const columns: DataTableColumn<AdminCustomerListItem>[] = [
  {
    id: "customer",
    header: "مشتری",
    cell: (u) => (
      <div>
        <Link
          href={`/admin/customers/${u.id}`}
          className="dxc-table__primary"
        >
          {u.displayName}
        </Link>
        <div className="dxc-table__muted">@{u.username}</div>
      </div>
    ),
  },
  {
    id: "role",
    header: "نقش",
    cell: (u) => (
      <AdminStatusIndicator
        status={u.role === "OWNER" ? "ok" : "unknown"}
        label={u.role}
      />
    ),
  },
  {
    id: "contact",
    header: "تماس",
    cell: (u) => (
      <div>
        <div>{u.email || "—"}</div>
        <div className="dxc-table__muted" dir="ltr">
          {u.phone ?? "—"}
        </div>
      </div>
    ),
  },
  {
    id: "verified",
    header: "تأیید",
    cell: (u) => (
      <span className="dxc-table__muted">
        {u.emailVerified ? "ایمیل✓" : "ایمیل—"} ·{" "}
        {u.phoneVerified ? "موبایل✓" : "موبایل—"}
      </span>
    ),
  },
  {
    id: "paid",
    header: "خرید موفق",
    cell: (u) => u.paidOrderCount.toLocaleString("fa-IR"),
  },
  {
    id: "spend",
    header: "عمر پرداختی (PAID)",
    cell: (u) => formatTomanFa(u.totalSpendToman),
  },
  {
    id: "tickets",
    header: "تیکت",
    cell: (u) => u.ticketCount.toLocaleString("fa-IR"),
  },
  {
    id: "created",
    header: "ثبت‌نام",
    cell: (u) => formatDateFa(u.createdAt),
  },
  {
    id: "actions",
    header: "اقدام",
    cell: (u) => (
      <div className="dxc-row-actions">
        <Link
          href={`/admin/customers/${u.id}`}
          className="dxc-row-actions__btn"
        >
          ۳۶۰
        </Link>
        {u.ticketCount > 0 ? (
          <Link
            href={`/admin/tickets?q=${encodeURIComponent(u.username)}`}
            className="dxc-row-actions__btn"
          >
            پشتیبانی
          </Link>
        ) : null}
      </div>
    ),
  },
];

export default async function AdminCustomersPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    role?: string;
    page?: string;
    pageSize?: string;
    sortBy?: string;
    sortDir?: string;
  }>;
}) {
  await requireAdminPage("/admin/customers");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page || "1") || 1);
  const pageSize = Math.min(100, Math.max(1, Number(sp.pageSize || "20") || 20));
  const sortBy = (
    ["createdAt", "displayName", "paidOrderCount", "totalSpendToman"] as const
  ).includes(sp.sortBy as never)
    ? (sp.sortBy as
        | "createdAt"
        | "displayName"
        | "paidOrderCount"
        | "totalSpendToman")
    : "createdAt";
  const sortDir = sp.sortDir === "asc" ? "asc" : "desc";
  const filterParams = {
    q: sp.q,
    role: sp.role,
    sortBy,
    sortDir,
    pageSize: String(pageSize),
  };

  const data = await fetchAdminCustomers({
    q: sp.q,
    role: sp.role,
    page,
    pageSize,
    sortBy,
    sortDir,
  });

  return (
    <section className="admin-page" aria-labelledby="admin-customers-heading">
      <AdminPageHeader
        eyebrow="عملیات مشتری"
        title="فهرست مشتریان"
        description="دایرکتوری عملیاتی با صفحه‌بندی سمت سرور. عمر پرداختی فقط جمع سفارش‌های PAID است — نه موجودی قابل برداشت."
        actions={
          <>
            {data ? <CustomersExportButton items={data.items} /> : null}
            <Link href="/admin/tickets" className="dxc-row-actions__btn">
              مرکز پشتیبانی
            </Link>
          </>
        }
      />

      <AdminSurface className="dxc-orders-panel">
        <AdminFilterBar>
          <label>
            <span>جستجو</span>
            <input
              type="search"
              name="q"
              placeholder="نام، ایمیل، موبایل…"
              defaultValue={sp.q ?? ""}
            />
          </label>
          <label>
            <span>نقش</span>
            <select name="role" defaultValue={sp.role ?? ""}>
              <option value="">همه</option>
              <option value="STUDENT">STUDENT</option>
              <option value="INSTRUCTOR">INSTRUCTOR</option>
              <option value="OWNER">OWNER</option>
            </select>
          </label>
          <label>
            <span>مرتب‌سازی</span>
            <select name="sortBy" defaultValue={sortBy}>
              <option value="createdAt">تاریخ ثبت‌نام</option>
              <option value="displayName">نام</option>
              <option value="paidOrderCount">تعداد خرید موفق</option>
              <option value="totalSpendToman">عمر پرداختی</option>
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
          <button type="submit">اعمال</button>
        </AdminFilterBar>

        {!data ? (
          <AdminErrorState
            title="خطا در دریافت"
            description="فهرست مشتریان از API قابل دریافت نبود."
          />
        ) : (
          <>
            {sortBy === "paidOrderCount" || sortBy === "totalSpendToman" ? (
              <Notice tone="warning" title="مرتب‌سازی محدود">
                مرتب‌سازی بر اساس خرید/عمر پرداختی روی حداکثر ۵۰۰ کاندیدای
                فیلترشده انجام می‌شود (نه کل پایگاه). اگر جمعیت مشتریان بیشتر
                باشد، رتبه‌بندی سراسری تضمین نمی‌شود.
              </Notice>
            ) : null}
            <AdminDataTable
              columns={columns}
              rows={data.items}
              caption="فهرست مشتریان"
              empty={
                <AdminEmptyState
                  title="مشتری یافت نشد"
                  description="با فیلتر فعلی نتیجه‌ای نیست."
                />
              }
            />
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
  );
}
