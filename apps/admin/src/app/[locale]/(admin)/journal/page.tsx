import { copy } from "@/i18n/copy";
import { DxcPagination } from "@/components/dxc/pagination";
import {
  DxcDataTable,
  DxcEmptyState,
  DxcErrorState,
  DxcFilterBar,
  DxcMetricCard,
  DxcMetricGrid,
  DxcPageHeader,
  DxcRow,
  DxcRowActions,
  DxcStatusTabs,
} from "@/components/dxc/page-kit";
import { DxcStatusChip } from "@/components/dxc/status-chip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Link } from "@/i18n/navigation";
import { CourseCoverThumb } from "@/components/dxc/course-cover-thumb";
import { fetchAdminArticles, formatDateFa } from "@/lib/admin";
import { previewAssetSrc } from "@/lib/course-cover";
import { requireAdminPage } from "@/lib/require-admin";
import { getTranslations, getLocale } from "next-intl/server";
import { publicWebHref } from "@/lib/site-url";

type SearchParams = Promise<{
  q?: string;
  status?: string;
  page?: string;
}>;

function buildHref(params: Record<string, string | undefined>, page: number) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v) qs.set(k, v);
  }
  qs.set("page", String(page));
  return `/journal?${qs.toString()}`;
}

export default async function JournalPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const locale = await getLocale();

  await requireAdminPage("/journal");
  const t = await getTranslations("ops");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page ?? "1") || 1);
  const status = sp.status ?? "all";
  const data = await fetchAdminArticles({
    q: sp.q,
    status,
    page,
    pageSize: 20,
    sortBy: "updatedAt",
    sortDir: "desc",
  });

  const filterParams = { q: sp.q, status: status !== "all" ? status : undefined };

  return (
    <div>
      <DxcPageHeader
        eyebrow={t("journalTitle")}
        title={t("journalTitle")}
        description={t("journalDescription")}
        actions={
          <Link href="/journal/new">
            <Button size="sm" type="button">
              {t("newArticle")}
            </Button>
          </Link>
        }
      />

      {!data ? (
        <DxcErrorState title={copy(locale, "mb6f51cadc402")} description={copy(locale, "m7107d1d2ec74")} />
      ) : (
        <>
          <DxcMetricGrid>
            <DxcMetricCard label={copy(locale, "mbf742c5a3d64")} value={data.counts.all} />
            <DxcMetricCard label={copy(locale, "m5c58e7b3bf56")} value={data.counts.published} />
            <DxcMetricCard label={copy(locale, "m7d739ea1cc07")} value={data.counts.draft} />
          </DxcMetricGrid>

          <DxcStatusTabs
            items={[
              { href: buildHref({ q: sp.q }, 1).replace(/status=[^&]*&?/, "").replace(/\?$/, "") || "/journal", label: copy(locale, "mbf742c5a3d64"), active: status === "all", count: data.counts.all },
              { href: `/journal?status=published${sp.q ? `&q=${encodeURIComponent(sp.q)}` : ""}`, label: copy(locale, "m5c58e7b3bf56"), active: status === "published", count: data.counts.published },
              { href: `/journal?status=draft${sp.q ? `&q=${encodeURIComponent(sp.q)}` : ""}`, label: copy(locale, "m7d739ea1cc07"), active: status === "draft", count: data.counts.draft },
            ]}
          />

          <DxcFilterBar>
            <Input name="q" placeholder={copy(locale, "m1fc039e00500")} defaultValue={sp.q ?? ""} />
            {status !== "all" ? (
              <input type="hidden" name="status" value={status} />
            ) : null}
          </DxcFilterBar>

          {data.items.length === 0 ? (
            <DxcEmptyState title={copy(locale, "m43ce765ce63e")} />
          ) : (
            <>
              <DxcDataTable
                headers={[copy(locale, "m1a9bdb20dee4"), copy(locale, "m40621f0fc8ff"), copy(locale, "me155b5a26b44"), copy(locale, "m915a6b85fe4e"), copy(locale, "m8d1cc546f412")]}
              >
                {data.items.map((a) => (
                  <DxcRow
                    key={a.id}
                    href={`/journal/${a.id}`}
                    cells={[
                      <div key="t" className="flex items-center gap-3">
                        <CourseCoverThumb
                          src={previewAssetSrc(a.coverAsset)}
                          title={a.title}
                        />
                        <div className="min-w-0">
                          <span className="block truncate font-medium">{a.title}</span>
                          <div className="truncate text-theme-xs text-gray-400" dir="ltr">
                            /journal/{a.slug}
                          </div>
                        </div>
                      </div>,
                      <DxcStatusChip
                        key="p"
                        status={a.published ? "ok" : "unknown"}
                        label={a.published ? copy(locale, "m5c58e7b3bf56") : copy(locale, "m7d739ea1cc07")}
                      />,
                      a.seo.issues.length === 0 ? copy(locale, "m63e5ac78b427") : a.seo.issues.join(copy(locale, "m2e1a34c35c52")),
                      formatDateFa(locale, a.updatedAt),
                    ]}
                    actions={
                      <DxcRowActions
                        editHref={`/journal/${a.id}`}
                        previewHref={
                          a.published
                            ? publicWebHref(`/journal/${a.slug}`)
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
                buildHref={(p) => buildHref(filterParams, p)}
              />
            </>
          )}
        </>
      )}
    </div>
  );
}