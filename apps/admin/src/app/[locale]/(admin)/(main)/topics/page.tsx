import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
import {
  DxcActionLink,
  DxcDataTable,
  DxcEmptyState,
  DxcErrorState,
  DxcFilterBar,
  DxcFilterField,
  DxcPageHeader,
  DxcPagination,
  DxcPanel,
  DxcRow,
  DxcRowActions,
  DxcStatusBadge,
} from "@/components/dxc/page-kit";
import { Input } from "@/components/ui/input";
import { fetchAdminTopics } from "@/lib/admin";
import { buildListHref, parsePage } from "@/lib/list-params";
import { requireAdminPage } from "@/lib/require-admin";
import { publicWebHref } from "@/lib/site-url";
import { publicationStatusLabel } from "@/lib/status-labels";

export default async function TopicsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  const locale = await getLocale();

  await requireAdminPage("/topics");
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const data = await fetchAdminTopics({
    q: sp.q,
    status: sp.status,
    page,
    pageSize: 50,
  });
  const filterParams = { q: sp.q, status: sp.status };

  return (
    <>
      <DxcPageHeader
        eyebrow={copy(locale, "m83f8b96a07c2")}
        title={copy(locale, "m1217ed895224")}
        description={copy(locale, "m7d9c88c24b8b")}
        actions={
          <DxcActionLink href="/topics/new">{copy(locale, "mcfca337e5d93")}</DxcActionLink>
        }
      />
      <DxcPanel>
        <DxcFilterBar>
          <DxcFilterField label={copy(locale, "m1fc039e00500")}>
            <Input name="q" defaultValue={sp.q ?? ""} />
          </DxcFilterField>
          <DxcFilterField label={copy(locale, "m55518965c603")}>
            <select
              name="status"
              defaultValue={sp.status ?? ""}
              className="h-10 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm dark:border-gray-800 dark:bg-transparent"
            >
              <option value="">{copy(locale, "mbf742c5a3d64")}</option>
              <option value="DRAFT">{copy(locale, "m7d739ea1cc07")}</option>
              <option value="PUBLISHED">{copy(locale, "m082d672dafc4")}</option>
              <option value="ARCHIVED">{copy(locale, "m5ac3e17b1057")}</option>
            </select>
          </DxcFilterField>
          <input type="hidden" name="page" value="1" />
        </DxcFilterBar>
        {!data ? (
          <DxcErrorState title={copy(locale, "mb6f51cadc402")} description={copy(locale, "ma73137ce0e0e")} />
        ) : data.items.length === 0 ? (
          <DxcEmptyState title={copy(locale, "meaf1d6fcfe2d")} />
        ) : (
          <>
            <DxcDataTable
              headers={[
                copy(locale, "m45dd06ba40e4"),
                copy(locale, "ma5df06bf169d"),
                copy(locale, "m8ae54bd449de"),
                copy(locale, "m55518965c603"),
                copy(locale, "m053abf8d2b90"),
                copy(locale, "m00dd211644fd"),
                copy(locale, "m1444ee0065a6"),
                copy(locale, "m8d1cc546f412"),
              ]}
            >
              {data.items.map((t) => (
                <DxcRow
                  key={t.id}
                  href={`/topics/${t.id}`}
                  cells={[
                    t.name,
                    <span key="s" dir="ltr">
                      {t.slug}
                    </span>,
                    t.parent?.name ?? "—",
                    <DxcStatusBadge
                      key="st"
                      status={t.status}
                      label={publicationStatusLabel(locale, t.status)}
                    />,
                    t.courseCount.toLocaleString(locale === "en" ? "en-US" : "fa-IR"),
                    t.articleCount.toLocaleString(locale === "en" ? "en-US" : "fa-IR"),
                    t.sortOrder.toLocaleString(locale === "en" ? "en-US" : "fa-IR"),
                  ]}
                  actions={
                    <DxcRowActions
                      editHref={`/topics/${t.id}`}
                      previewHref={
                        t.status === "PUBLISHED"
                          ? publicWebHref(`/topics/${t.slug}`)
                          : null
                      }
                    />
                  }
                />
              ))}
            </DxcDataTable>
            <DxcPagination
              page={data.page}
              totalPages={data.totalPages}
              total={data.total}
              buildHref={(p) => buildListHref("/topics", filterParams, p)}
            />
          </>
        )}
      </DxcPanel>
    </>
  );
}