import { requireAdminPage } from "../../../components/admin/require-owner";
import Link from "next/link";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminPageHeader,
  AdminStatusIndicator,
  AdminSurface,
  AdminPageContainer,
} from "../../../components/admin/control/primitives";
import {
  AdminDataTable,
  AdminPagination,
  type DataTableColumn,
} from "../../../components/admin/control/data-table";
import { fetchAdminPaths, type AdminPath } from "../../../lib/admin";

const columns: DataTableColumn<AdminPath>[] = [
  {
    id: "title",
    header: "مسیر",
    cell: (path) => (
      <div>
        <Link href={`/admin/paths/${path.id}`} className="dxc-table__primary">
          {path.title}
        </Link>
        <div className="dxc-table__muted" dir="ltr">
          /paths/{path.slug}
        </div>
      </div>
    ),
  },
  {
    id: "steps",
    header: "گام‌ها",
    cell: (path) => path.steps.length.toLocaleString("fa-IR"),
  },
  {
    id: "status",
    header: "وضعیت",
    cell: (path) => (
      <AdminStatusIndicator
        status={path.published ? "ok" : "attention"}
        label={path.published ? "منتشر" : "پیش‌نویس"}
      />
    ),
  },
];

export default async function AdminPathsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; pageSize?: string; q?: string }>;
}) {
  await requireAdminPage("/admin/paths");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page || "1") || 1);
  const pageSize = Math.min(100, Math.max(1, Number(sp.pageSize || "50") || 50));
  const data = await fetchAdminPaths({ page, pageSize, q: sp.q });

  return (
    <AdminPageContainer>
      <section className="admin-page" aria-labelledby="admin-paths-heading">
      <AdminPageHeader
        eyebrow="نقشهٔ راه · Wave 14"
        title="مسیرها"
        description={
          <>
            هر مسیر منتشرشده در{" "}
            <Link href="/paths">صفحهٔ نقشهٔ راه</Link> دیده می‌شود. فهرست با
            صفحه‌بندی پایگاه‌داده و شمارش کل دقیق است.
          </>
        }
        actions={
          <Link
            href="/admin/paths/new"
            className="dxc-row-actions__btn dxc-row-actions__btn--primary"
          >
            مسیر جدید
          </Link>
        }
      />

      {!data ? (
        <AdminErrorState title="خطا" description="دریافت مسیرها ممکن نشد." />
      ) : (
        <AdminSurface className="dxc-orders-panel">
          <AdminDataTable
            columns={columns}
            rows={data.items}
            caption="مسیرهای یادگیری"
            empty={
              <AdminEmptyState
                title="مسیری ثبت نشده"
                description="با «مسیر جدید» شروع کنید."
              />
            }
          />
          <AdminPagination
            page={data.page}
            totalPages={data.totalPages}
            total={data.total}
            buildHref={(p) => {
              const qs = new URLSearchParams();
              if (sp.q) qs.set("q", sp.q);
              qs.set("page", String(p));
              qs.set("pageSize", String(pageSize));
              return `/admin/paths?${qs.toString()}`;
            }}
          />
        </AdminSurface>
      )}
    </section>
    </AdminPageContainer>
  );
}
