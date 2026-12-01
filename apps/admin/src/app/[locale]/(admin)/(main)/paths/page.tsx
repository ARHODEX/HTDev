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
  DxcStatusBadge,
} from "@/components/dxc/page-kit";
import { fetchAdminPaths } from "@/lib/admin";
import { buildListHref, parsePage, parsePageSize } from "@/lib/list-params";
import { requireAdminPage } from "@/lib/require-admin";
import { publicWebHref } from "@/lib/site-url";

export default async function PathsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; pageSize?: string; q?: string }>;
}) {
  const locale = await getLocale();

  await requireAdminPage("/paths");
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const pageSize = parsePageSize(sp.pageSize, 50);
  const data = await fetchAdminPaths({ page, pageSize, q: sp.q });
  const filterParams = { q: sp.q, pageSize: String(pageSize) };

  return (
    <>
      <DxcPageHeader
        eyebrow={copy(locale, "mbf83b3b19c56")}
        title={copy(locale, "mce4ea520f0c3")}
        description={copy(locale, "mb019cb100af5")}
        actions={
          <DxcActionLink href="/paths/new">{copy(locale, "m56a0afdd1df3")}</DxcActionLink>
        }
      />
      <DxcPanel>
        <form method="get" className="mb-4 flex flex-wrap gap-3">
          <input
            name="q"
            placeholder={copy(locale, "m1fc039e00500")}
            defaultValue={sp.q ?? ""}
            className="h-10 rounded-lg border px-3"
          />
          <input type="hidden" name="pageSize" value={String(pageSize)} />
          <DxcButton type="submit" size="sm">
            {copy(locale, "m72513b9f3f37")}</DxcButton>
        </form>
        {!data ? (
          <DxcErrorState title={copy(locale, "mb6f51cadc402")} description={copy(locale, "md6bd7cddcf1f")} />
        ) : data.items.length === 0 ? (
          <DxcEmptyState title={copy(locale, "md7e04147d73d")} />
        ) : (
          <>
            <DxcDataTable headers={[copy(locale, "ma2a1682c8d55"), copy(locale, "m212532697ae5"), copy(locale, "m55518965c603"), copy(locale, "m8d1cc546f412")]}>
              {data.items.map((p) => (
                <DxcRow
                  key={p.id}
                  href={`/paths/${p.id}`}
                  cells={[
                    <div key="t">
                      <p className="font-medium">{p.title}</p>
                      <p className="text-xs text-gray-500" dir="ltr">
                        /paths/{p.slug}
                      </p>
                    </div>,
                    p.steps.length.toLocaleString(locale === "en" ? "en-US" : "fa-IR"),
                    <DxcStatusBadge
                      key="s"
                      status={p.published ? "PUBLISHED" : "DRAFT"}
                      label={p.published ? copy(locale, "m5c58e7b3bf56") : copy(locale, "m7d739ea1cc07")}
                    />,
                  ]}
                  actions={
                    <DxcRowActions
                      editHref={`/paths/${p.id}`}
                      previewHref={publicWebHref(`/paths/${p.slug}`)}
                    />
                  }
                />
              ))}
            </DxcDataTable>
            <DxcPagination
              page={data.page}
              totalPages={data.totalPages}
              total={data.total}
              buildHref={(pg) => buildListHref("/paths", filterParams, pg)}
            />
          </>
        )}
      </DxcPanel>
    </>
  );
}