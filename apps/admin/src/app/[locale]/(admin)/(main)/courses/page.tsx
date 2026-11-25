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
        eyebrow="آموزش و کاتالوگ"
        title="عملیات دوره‌ها"
        description="فهرست عملیاتی با صفحه‌بندی، جستجو، فیلتر و مرتب‌سازی سمت سرور."
        actions={
          <DxcActionLink href="/courses/new">دوره جدید</DxcActionLink>
        }
      />

      <DxcPanel>
        <DxcFilterBar
          title="فیلتر کاتالوگ"
          hint="جستجو و پالایش فهرست دوره‌ها"
          clearHref={hasActiveFilters ? "/courses" : undefined}
        >
          <DxcFilterField label="جستجو" className="sm:col-span-2 xl:col-span-1">
            <Input
              type="search"
              name="q"
              placeholder="عنوان، اسلاگ یا مدرس…"
              defaultValue={sp.q ?? ""}
            />
          </DxcFilterField>
          <DxcFilterField label="انتشار">
            <select
              name="publicationStatus"
              defaultValue={sp.publicationStatus ?? ""}
              className={filterControlClass}
            >
              <option value="">همه</option>
              <option value="DRAFT">پیش‌نویس</option>
              <option value="PUBLISHED">منتشرشده</option>
              <option value="UNPUBLISHED">برداشته‌شده</option>
              <option value="ARCHIVED">بایگانی</option>
            </select>
          </DxcFilterField>
          <DxcFilterField label="پیشنهاد">
            <select
              name="offerKind"
              defaultValue={sp.offerKind ?? ""}
              className={filterControlClass}
            >
              <option value="">همه</option>
              <option value="PAID">پولی</option>
              <option value="FREE">رایگان</option>
              <option value="PRE_SALE">پیش‌فروش</option>
              <option value="COMING_SOON">به‌زودی</option>
            </select>
          </DxcFilterField>
          <DxcFilterField label="مرتب‌سازی">
            <select
              name="sortBy"
              defaultValue={sortBy}
              className={filterControlClass}
            >
              <option value="updatedAt">به‌روزرسانی</option>
              <option value="title">عنوان</option>
              <option value="sortOrder">ترتیب نمایش</option>
              <option value="orderCount">تعداد سفارش</option>
              <option value="priceToman">قیمت</option>
            </select>
          </DxcFilterField>
          <DxcFilterField label="جهت">
            <select
              name="sortDir"
              defaultValue={sortDir}
              className={filterControlClass}
            >
              <option value="desc">نزولی</option>
              <option value="asc">صعودی</option>
            </select>
          </DxcFilterField>
          <input type="hidden" name="pageSize" value={String(pageSize)} />
          <input type="hidden" name="page" value="1" />
        </DxcFilterBar>

        {!data ? (
          <DxcErrorState
            title="دریافت دوره‌ها ممکن نشد"
            description="API دوره‌ها پاسخ نداد. نشست یا سرویس API را بررسی کنید."
          />
        ) : data.items.length === 0 ? (
          <DxcEmptyState title="دوره‌ای یافت نشد" />
        ) : (
          <>
            <DxcDataTable
              headers={[
                "دوره",
                "انتشار",
                "پیشنهاد",
                "قیمت",
                "سفارش",
                "به‌روزرسانی",
                "عملیات",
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
                      label={publicationStatusLabel(c.publicationStatus)}
                    />,
                    offerKindLabel(c.offerKind),
                    c.priceLabel,
                    c.orderCount.toLocaleString("fa-IR"),
                    formatDateFa(c.updatedAt),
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
