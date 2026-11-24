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
  AdminPagination,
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

export default async function AdminCategoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; pageSize?: string; q?: string }>;
}) {
  await requireAdminPage("/admin/categories");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page || "1") || 1);
  const pageSize = Math.min(100, Math.max(1, Number(sp.pageSize || "50") || 50));
  const data = await fetchAdminCategories({ page, pageSize, q: sp.q });

  return (
    <AdminPageContainer>
      <section className="admin-page" aria-labelledby="admin-cats-heading">
      <AdminPageHeader
        eyebrow="کاتالوگ · Wave 14"
        title="دسته‌بندی‌ها"
        description="ساختار موضوعی دوره‌ها با صفحه‌بندی سمت پایگاه‌داده و شمارش کل دقیق."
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
          <AdminDataTable
            columns={columns}
            rows={data.items}
            caption="دسته‌بندی‌ها"
            empty={
              <AdminEmptyState
                title="دسته‌ای ثبت نشده"
                description="با «دسته جدید» شروع کنید."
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
              return `/admin/categories?${qs.toString()}`;
            }}
          />
        </AdminSurface>
      )}
    </section>
    </AdminPageContainer>
  );
}
