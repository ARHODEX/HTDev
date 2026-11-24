import { requireAdminPage } from "../../../components/admin/require-owner";
import Link from "next/link";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminPageHeader,
  AdminSurface,
  AdminPageContainer,
} from "../../../components/admin/control/primitives";
import {
  AdminDataTable,
  AdminFilterBar,
  AdminPagination,
  type DataTableColumn,
} from "../../../components/admin/control/data-table";
import {
  fetchAdminActivity,
  formatDateFa,
  type AdminActivityItem,
} from "../../../lib/admin";

type SearchParams = Promise<{
  q?: string;
  page?: string;
  entityType?: string;
  action?: string;
  from?: string;
  to?: string;
}>;

function buildHref(
  params: Record<string, string | undefined>,
  page: number,
) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v) qs.set(k, v);
  }
  qs.set("page", String(page));
  return `/admin/activity?${qs.toString()}`;
}

const columns: DataTableColumn<AdminActivityItem>[] = [
  {
    id: "time",
    header: "زمان",
    cell: (row) => formatDateFa(row.createdAt),
  },
  {
    id: "action",
    header: "اقدام",
    cell: (row) => (
      <code className="dxc-table__muted" dir="ltr">
        {row.action}
      </code>
    ),
  },
  {
    id: "summary",
    header: "خلاصه",
    cell: (row) => row.summary,
  },
  {
    id: "actor",
    header: "بازیگر",
    cell: (row) =>
      row.actor ? (
        <Link href={`/admin/customers/${row.actor.id}`}>
          {row.actor.displayName}
        </Link>
      ) : (
        "سیستم"
      ),
  },
  {
    id: "entity",
    header: "موجودیت",
    cell: (row) => (
      <span className="dxc-table__muted" dir="ltr">
        {row.entityType}
        {row.entityId ? ` · ${row.entityId.slice(0, 12)}` : ""}
      </span>
    ),
  },
];

export default async function AdminActivityPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireAdminPage("/admin/activity");
  const sp = await searchParams;
  const q = sp.q?.trim() || undefined;
  const entityType = sp.entityType?.trim() || undefined;
  const action = sp.action?.trim() || undefined;
  const from = sp.from?.trim() || undefined;
  const to = sp.to?.trim() || undefined;
  const page = Math.max(1, Number(sp.page) || 1);

  const data = await fetchAdminActivity({
    q,
    entityType,
    action,
    from,
    to,
    page,
    pageSize: 30,
  });

  return (
    <AdminPageContainer>
      <section className="admin-page" aria-labelledby="admin-activity-heading">
      <AdminPageHeader
        eyebrow="امنیت · Wave 8"
        title="مرکز فعالیت و ممیزی"
        description="لاگ اقدامات OWNER از ActivityLog. سکرت، OTP، توکن و کلید در metadata سانسور می‌شود. ویرایش تاریخچه ممکن نیست."
        actions={
          <Link href="/admin/security" className="dxc-row-actions__btn">
            مرکز امنیت
          </Link>
        }
      />

      {!data ? (
        <AdminErrorState
          title="خطا"
          description="دریافت لاگ فعالیت ممکن نشد."
        />
      ) : (
        <AdminSurface className="dxc-orders-panel">
          <AdminFilterBar>
            <label>
              <span>جستجو</span>
              <input
                type="search"
                name="q"
                defaultValue={q ?? ""}
                placeholder="خلاصه یا action…"
              />
            </label>
            <label>
              <span>نوع موجودیت</span>
              <input
                type="text"
                name="entityType"
                defaultValue={entityType ?? ""}
                placeholder="مثلاً Order"
                dir="ltr"
              />
            </label>
            <label>
              <span>Action</span>
              <input
                type="text"
                name="action"
                defaultValue={action ?? ""}
                placeholder="مثلاً order.refund"
                dir="ltr"
              />
            </label>
            <label>
              <span>از تاریخ</span>
              <input type="date" name="from" defaultValue={from ?? ""} />
            </label>
            <label>
              <span>تا تاریخ</span>
              <input type="date" name="to" defaultValue={to ?? ""} />
            </label>
            <button type="submit">اعمال</button>
          </AdminFilterBar>

          <AdminDataTable
            columns={columns}
            rows={data.items}
            caption="لاگ فعالیت ادمین"
            empty={
              <AdminEmptyState
                title="رویدادی نیست"
                description="با فیلتر فعلی چیزی ثبت نشده."
              />
            }
          />
          <AdminPagination
            page={data.page}
            totalPages={data.totalPages}
            total={data.total}
            buildHref={(p) =>
              buildHref({ q, entityType, action, from, to }, p)
            }
          />
        </AdminSurface>
      )}
    </section>
    </AdminPageContainer>
  );
}
