import {
  DxcActionLink,
  DxcButton,
  DxcDataTable,
  DxcEmptyState,
  DxcErrorState,
  DxcPageHeader,
  DxcPagination,
  DxcPanel,
  DxcRow,
  DxcRowActions,
} from "@/components/dxc/page-kit";
import { fetchAdminCategories } from "@/lib/admin";
import { buildListHref, parsePage, parsePageSize } from "@/lib/list-params";
import { requireAdminPage } from "@/lib/require-admin";

export default async function CategoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; pageSize?: string; q?: string }>;
}) {
  await requireAdminPage("/categories");
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const pageSize = parsePageSize(sp.pageSize, 50);
  const data = await fetchAdminCategories({ page, pageSize, q: sp.q });
  const filterParams = { q: sp.q, pageSize: String(pageSize) };

  return (
    <>
      <DxcPageHeader
        eyebrow="کاتالوگ"
        title="دسته‌بندی‌ها"
        description="ساختار موضوعی دوره‌ها با صفحه‌بندی سمت سرور."
        actions={
          <DxcActionLink href="/categories/new">دسته جدید</DxcActionLink>
        }
      />
      <DxcPanel>
        <form method="get" className="mb-4 flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-sm">
            جستجو
            <input
              name="q"
              defaultValue={sp.q ?? ""}
              className="h-10 rounded-lg border border-gray-200 bg-white px-3 dark:border-gray-800 dark:bg-transparent"
            />
          </label>
          <input type="hidden" name="pageSize" value={String(pageSize)} />
          <DxcButton type="submit" size="sm">
            اعمال
          </DxcButton>
        </form>
        {!data ? (
          <DxcErrorState title="خطا" description="دریافت دسته‌ها ممکن نشد." />
        ) : data.items.length === 0 ? (
          <DxcEmptyState title="دسته‌ای ثبت نشده" />
        ) : (
          <>
            <DxcDataTable
              headers={["عنوان", "اسلاگ", "ترتیب", "دوره", "خلاصه", "عملیات"]}
            >
              {data.items.map((c) => (
                <DxcRow
                  key={c.id}
                  href={`/categories/${c.id}`}
                  cells={[
                    c.title,
                    <span key="slug" dir="ltr">
                      {c.slug}
                    </span>,
                    c.sortOrder.toLocaleString("fa-IR"),
                    c.courseCount.toLocaleString("fa-IR"),
                    c.summary ?? "—",
                  ]}
                  actions={
                    <DxcRowActions editHref={`/categories/${c.id}`} />
                  }
                />
              ))}
            </DxcDataTable>
            <DxcPagination
              page={data.page}
              totalPages={data.totalPages}
              total={data.total}
              buildHref={(p) => buildListHref("/categories", filterParams, p)}
            />
          </>
        )}
      </DxcPanel>
    </>
  );
}