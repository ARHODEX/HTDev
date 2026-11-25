import fs from "node:fs";
import path from "node:path";

const root = path.join(
  import.meta.dirname,
  "../src/app/[locale]/(admin)/(main)",
);

function w(rel, content) {
  const full = path.join(root, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content);
}

w(
  "categories/page.tsx",
  `import {
  DxcButton, DxcDataTable, DxcEmptyState, DxcErrorState, DxcLink, DxcPageHeader,
  DxcPagination, DxcPanel, DxcRow,
} from "@/components/dxc/page-kit";
import { Input } from "@/components/ui/input";
import { fetchAdminCategories, formatDateFa } from "@/lib/admin";
import { buildListHref, parsePage, parsePageSize } from "@/lib/list-params";
import { requireAdminPage } from "@/lib/require-admin";

export default async function CategoriesPage({
  searchParams,
}: { searchParams: Promise<{ page?: string; pageSize?: string; q?: string }> }) {
  await requireAdminPage("/categories");
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const pageSize = parsePageSize(sp.pageSize, 50);
  const data = await fetchAdminCategories({ page, pageSize, q: sp.q });
  const filterParams = { q: sp.q, pageSize: String(pageSize) };

  return (
    <>
      <DxcPageHeader eyebrow="کاتالوگ" title="دسته‌بندی‌ها" description="ساختار موضوعی دوره‌ها با صفحه‌بندی سمت سرور."
        actions={<DxcButton asChild><DxcLink href="/categories/new">دسته جدید</DxcLink></DxcButton>} />
      <DxcPanel>
        <form method="get" className="mb-4 flex flex-wrap items-end gap-3">
          <label className="text-sm">جستجو<input name="q" defaultValue={sp.q ?? ""} className="ms-2 rounded-lg border px-3 py-2" /></label>
          <input type="hidden" name="pageSize" value={String(pageSize)} />
          <DxcButton type="submit" size="sm">اعمال</DxcButton>
        </form>
        {!data ? <DxcErrorState title="خطا" description="دریافت دسته‌ها ممکن نشد." /> :
         data.items.length === 0 ? <DxcEmptyState title="دسته‌ای ثبت نشده" /> : (
          <>
            <DxcDataTable headers={["عنوان", "اسلاگ", "ترتیب", "دوره", "خلاصه"]}>
              {data.items.map((c) => (
                <DxcRow key={c.id} href={\`/categories/\${c.id}\`} cells={[
                  c.title, <span key="s" dir="ltr">{c.slug}</span>, c.sortOrder.toLocaleString("fa-IR"),
                  c.courseCount.toLocaleString("fa-IR"), c.summary ?? "—",
                ]} />
              ))}
            </DxcDataTable>
            <DxcPagination page={data.page} totalPages={data.totalPages} total={data.total}
              buildHref={(p) => buildListHref("/categories", filterParams, p)} />
          </>
        )}
      </DxcPanel>
    </>
  );
}
`,
);

console.log("Scaffolded categories");