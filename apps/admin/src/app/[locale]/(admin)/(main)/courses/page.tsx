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
  filterControlClass,
} from "@/components/dxc/page-kit";
import { Input } from "@/components/ui/input";
import { fetchAdminCourses, formatDateFa } from "@/lib/admin";
import { formatTomanFa } from "@/lib/format-fa";
import { courseCoverSrc } from "@/lib/course-cover";
import { buildListHref, parsePage, parsePageSize } from "@/lib/list-params";
import { requireAdminPage } from "@/lib/require-admin";
import { publicWebHref } from "@/lib/site-url";
import { offerKindLabel, publicationStatusLabel } from "@/lib/status-labels";

export default async function CoursesPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    page?: string;
    pageSize?: string;
    publicationStatus?: string;
    offerKind?: string;
    sortBy?: string;
    sortDir?: string;
  }>;
}) {
  const locale = await getLocale();

  await requireAdminPage("/courses");
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const pageSize = parsePageSize(sp.pageSize, 20);
  const sortBy = (
    ["title", "updatedAt", "sortOrder", "orderCount", "priceToman"] as const
  ).includes(sp.sortBy as never)
    ? (sp.sortBy as
        | "title"
        | "updatedAt"
        | "sortOrder"
        | "orderCount"
        | "priceToman")
    : "updatedAt";
  const sortDir = sp.sortDir === "asc" ? "asc" : "desc";

  const filterParams = {
    q: sp.q,
    publicationStatus: sp.publicationStatus,
    offerKind: sp.offerKind,
    sortBy,
    sortDir,
    pageSize: String(pageSize),
  };

  const data = await fetchAdminCourses({
    q: sp.q,
    page,
    pageSize,
    publicationStatus: sp.publicationStatus,
    offerKind: sp.offerKind,
    sortBy,
    sortDir,
  });

  const hasActiveFilters = Boolean(
    sp.q || sp.publicationStatus || sp.offerKind || sp.sortBy || sp.sortDir,
  );

  return (
    <>
      <DxcPageHeader
        eyebrow={copy(locale, "ma71558b9153a")}
        title={copy(locale, "m5e7af12841c7")}
        description={copy(locale, "m356688402a2f")}
        actions={
          <DxcActionLink href="/courses/new">{copy(locale, "m5566415ee19f")}</DxcActionLink>
        }
      />

      <DxcPanel>
        <DxcFilterBar
          title={copy(locale, "m8aba4e3b52ee")}
          hint={copy(locale, "m434500fee763")}
          clearHref={hasActiveFilters ? "/courses" : undefined}
        >
          <DxcFilterField label={copy(locale, "m1fc039e00500")} className="sm:col-span-2 xl:col-span-1">
            <Input
              type="search"
              name="q"
              placeholder={copy(locale, "mc55f7d45e416")}
              defaultValue={sp.q ?? ""}
            />
          </DxcFilterField>
          <DxcFilterField label={copy(locale, "m40621f0fc8ff")}>
            <select
              name="publicationStatus"
              defaultValue={sp.publicationStatus ?? ""}
              className={filterControlClass}
            >
              <option value="">{copy(locale, "mbf742c5a3d64")}</option>
              <option value="DRAFT">{copy(locale, "m7d739ea1cc07")}</option>
              <option value="PUBLISHED">{copy(locale, "m082d672dafc4")}</option>
              <option value="UNPUBLISHED">{copy(locale, "m845103377bf6")}</option>
              <option value="ARCHIVED">{copy(locale, "m5ac3e17b1057")}</option>
            </select>
          </DxcFilterField>
          <DxcFilterField label={copy(locale, "m17ce2758548f")}>
            <select
              name="offerKind"
              defaultValue={sp.offerKind ?? ""}
              className={filterControlClass}
            >
              <option value="">{copy(locale, "mbf742c5a3d64")}</option>
              <option value="PAID">{copy(locale, "mf96c471485d2")}</option>
              <option value="FREE">{copy(locale, "m158973b33f2f")}</option>
              <option value="PRE_SALE">{copy(locale, "m99ee461f5480")}</option>
              <option value="COMING_SOON">{copy(locale, "m9d45831bccf2")}</option>
            </select>
          </DxcFilterField>
          <DxcFilterField label={copy(locale, "me86892624170")}>
            <select
              name="sortBy"
              defaultValue={sortBy}
              className={filterControlClass}
            >
              <option value="updatedAt">{copy(locale, "m915a6b85fe4e")}</option>
              <option value="title">{copy(locale, "m1a9bdb20dee4")}</option>
              <option value="sortOrder">{copy(locale, "m5af8b2b03a43")}</option>
              <option value="orderCount">{copy(locale, "m92bddd65a6da")}</option>
              <option value="priceToman">{copy(locale, "m3b7bf19f02b4")}</option>
            </select>
          </DxcFilterField>
          <DxcFilterField label={copy(locale, "mf1556e328b27")}>
            <select
              name="sortDir"
              defaultValue={sortDir}
              className={filterControlClass}
            >
              <option value="desc">{copy(locale, "m5229128ed82f")}</option>
              <option value="asc">{copy(locale, "m59d893fcdfba")}</option>
            </select>
          </DxcFilterField>
          <input type="hidden" name="pageSize" value={String(pageSize)} />
          <input type="hidden" name="page" value="1" />
        </DxcFilterBar>

        {!data ? (
          <DxcErrorState
            title={copy(locale, "m5d0f26f7ed20")}
            description={copy(locale, "mb48d05115269")}
          />
        ) : data.items.length === 0 ? (
          <DxcEmptyState title={copy(locale, "md52a90c48d0e")} />
        ) : (
          <>
            <DxcDataTable
              headers={[
                copy(locale, "m053abf8d2b90"),
                copy(locale, "m40621f0fc8ff"),
                copy(locale, "m17ce2758548f"),
                copy(locale, "m3b7bf19f02b4"),
                copy(locale, "mbea6a97262e0"),
                copy(locale, "m915a6b85fe4e"),
                copy(locale, "m8d1cc546f412"),
              ]}
            >
              {data.items.map((c) => (
                <DxcRow
                  key={c.id}
                  href={`/courses/${c.id}`}
                  cells={[
                    <CourseTitleCell
                      key="t"
                      title={c.title}
                      slug={c.slug}
                      coverSrc={courseCoverSrc(c.coverAsset, c.slug)}
                    />,
                    <DxcStatusBadge
                      key="pub"
                      status={c.publicationStatus}
                      label={publicationStatusLabel(locale, c.publicationStatus)}
                    />,
                    offerKindLabel(locale, c.offerKind),
                    formatTomanFa(locale, c.priceToman),
                    c.orderCount.toLocaleString(locale === "en" ? "en-US" : "fa-IR"),
                    formatDateFa(locale, c.updatedAt),
                  ]}
                  actions={
                    <DxcRowActions
                      editHref={`/courses/${c.id}`}
                      previewHref={publicWebHref(`/courses/${c.slug}`)}
                    />
                  }
                />
              ))}
            </DxcDataTable>
            <DxcPagination
              page={data.page}
              totalPages={data.totalPages}
              total={data.total}
              buildHref={(p) => buildListHref("/courses", filterParams, p)}
            />
          </>
        )}
      </DxcPanel>
    </>
  );
}

function CourseTitleCell({
  title,
  slug,
  coverSrc,
}: {
  title: string;
  slug: string;
  coverSrc: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="relative size-11 shrink-0 overflow-hidden rounded-xl border border-gray-200 bg-gray-50 shadow-theme-xs dark:border-gray-800 dark:bg-gray-900">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={coverSrc}
          alt=""
          width={44}
          height={44}
          className="size-full object-cover"
          loading="lazy"
        />
      </span>
      <div className="min-w-0">
        <p className="truncate font-medium text-gray-800 dark:text-white/90">
          {title}
        </p>
        <p
          className="truncate text-theme-xs text-gray-500 dark:text-gray-400"
          dir="ltr"
        >
          {slug}
        </p>
      </div>
    </div>
  );
}
