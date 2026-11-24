import { requireAdminPage } from "../../../components/admin/require-owner";
import Link from "next/link";
import { AdminListCapNotice } from "../../../components/admin/control/list-cap-notice";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminPageHeader,
  AdminSurface,
} from "../../../components/admin/control/primitives";
import {
  AdminDataTable,
  type DataTableColumn,
} from "../../../components/admin/control/data-table";
import { fetchAdminCategories } from "../../../lib/admin";

type CategoryRow = {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  sortOrder: number;
  courseCount: number;
};

const columns: DataTableColumn<CategoryRow>[] = [
  {
    id: "title",
    header: "عنوان",
    cell: (c) => (
      <Link href={`/admin/categories/${c.id}`} className="dxc-table__primary">
        {c.title}
      </Link>
    ),
  },
  {
    id: "slug",
    header: "اسلاگ",
    cell: (c) => (
      <span className="dxc-table__muted" dir="ltr">
        {c.slug}
      </span>
    ),
  },
  {
    id: "sort",
    header: "ترتیب",
    cell: (c) => c.sortOrder.toLocaleString("fa-IR"),
  },
  {
    id: "courses",
    header: "تعداد دوره",
    cell: (c) => c.courseCount.toLocaleString("fa-IR"),
  },
  {
    id: "summary",
    header: "خلاصه",
    cell: (c) => c.summary ?? "—",
  },
];

export default async function AdminCategoriesPage() {
  await requireAdminPage("/admin/categories");
  const data = await fetchAdminCategories();

  return (
    <section className="admin-page" aria-labelledby="admin-cats-heading">
      <AdminPageHeader
        eyebrow="کاتالوگ · Wave 9"
        title="دسته‌بندی‌ها"
        description="ساختار موضوعی دوره‌ها. فهرست فعلی بدون صفحه‌بندی API است؛ حجم کاتالوگ معمولاً کوچک می‌ماند."
        actions={
          <Link
            href="/admin/categories/new"
            className="dxc-row-actions__btn dxc-row-actions__btn--primary"
          >
            دسته جدید
          </Link>
        }
      />

      {!data ? (
        <AdminErrorState title="خطا" description="دریافت دسته‌ها ممکن نشد." />
      ) : (
        <AdminSurface className="dxc-orders-panel">
          <AdminListCapNotice loaded={data.length} cap={500} noun="دسته" />
          <AdminDataTable
            columns={columns}
            rows={data}
            caption="دسته‌بندی‌ها"
            empty={
              <AdminEmptyState
                title="دسته‌ای ثبت نشده"
                description="با «دسته جدید» شروع کنید."
              />
            }
          />
          <p className="dxc-pagination__meta">
            {data.length.toLocaleString("fa-IR")} دسته
          </p>
        </AdminSurface>
      )}
    </section>
  );
}
