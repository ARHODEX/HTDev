import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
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
  const locale = await getLocale();

  await requireAdminPage("/categories");
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const pageSize = parsePageSize(sp.pageSize, 50);
  const data = await fetchAdminCategories({ page, pageSize, q: sp.q });
  const filterParams = { q: sp.q, pageSize: String(pageSize) };

  return (
    <>
      <DxcPageHeader
        eyebrow={copy(locale, "m83f8b96a07c2")}
        title={copy(locale, "mfb6c30f397ae")}
        description={copy(locale, "m6ba3a5e30468")}
        actions={
          <DxcActionLink href="/categories/new">{copy(locale, "m6ba132914e46")}</DxcActionLink>
        }
      />
      <DxcPanel>
        <form method="get" className="mb-4 flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-sm">
            {copy(locale, "m1fc039e00500")}<input
              name="q"
              defaultValue={sp.q ?? ""}
              className="h-10 rounded-lg border border-gray-200 bg-white px-3 dark:border-gray-800 dark:bg-transparent"
            />
          </label>
          <input type="hidden" name="pageSize" value={String(pageSize)} />
          <DxcButton type="submit" size="sm">
            {copy(locale, "m72513b9f3f37")}</DxcButton>
        </form>
        {!data ? (
          <DxcErrorState title={copy(locale, "mb6f51cadc402")} description={copy(locale, "mf322c098f4d5")} />
        ) : data.items.length === 0 ? (
          <DxcEmptyState title={copy(locale, "m766d23e42bf2")} />
        ) : (
          <>
            <DxcDataTable
              headers={[copy(locale, "m1a9bdb20dee4"), copy(locale, "ma5df06bf169d"), copy(locale, "m1444ee0065a6"), copy(locale, "m053abf8d2b90"), copy(locale, "m133bc3507ca3"), copy(locale, "m8d1cc546f412")]}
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
                    c.sortOrder.toLocaleString(locale === "en" ? "en-US" : "fa-IR"),
                    c.courseCount.toLocaleString(locale === "en" ? "en-US" : "fa-IR"),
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