import { requireAdminPage } from "../../../components/admin/require-owner";
import Link from "next/link";
import { AdminListCapNotice } from "../../../components/admin/control/list-cap-notice";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminPageHeader,
  AdminStatusIndicator,
  AdminSurface,
} from "../../../components/admin/control/primitives";
import {
  AdminDataTable,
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

export default async function AdminPathsPage() {
  await requireAdminPage("/admin/paths");
  const paths = await fetchAdminPaths();

  return (
    <section className="admin-page" aria-labelledby="admin-paths-heading">
      <AdminPageHeader
        eyebrow="نقشهٔ راه · Wave 9"
        title="مسیرها"
        description={
          <>
            هر مسیر منتشرشده در{" "}
            <Link href="/paths">صفحهٔ نقشهٔ راه</Link> دیده می‌شود. عنوان و لید
            صفحه را از <Link href="/admin/cms">CMS پایه</Link> ویرایش کنید.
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

      {!paths ? (
        <AdminErrorState title="خطا" description="دریافت مسیرها ممکن نشد." />
      ) : (
        <AdminSurface className="dxc-orders-panel">
          <AdminListCapNotice loaded={paths.length} cap={500} noun="مسیر" />
          <AdminDataTable
            columns={columns}
            rows={paths}
            caption="مسیرهای یادگیری"
            empty={
              <AdminEmptyState
                title="مسیری ثبت نشده"
                description="با «مسیر جدید» شروع کنید."
              />
            }
          />
          <p className="dxc-pagination__meta">
            {paths.length.toLocaleString("fa-IR")} مسیر
          </p>
        </AdminSurface>
      )}
    </section>
  );
}
