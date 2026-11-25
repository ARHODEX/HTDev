import {
  DxcActionLink,
  DxcDataTable,
  DxcEmptyState,
  DxcErrorState,
  DxcFilterBar,
  DxcFilterField,
  DxcLink,
  DxcPageHeader,
  DxcPagination,
  DxcPanel,
  DxcRow,
  DxcStatusBadge,
} from "@/components/dxc/page-kit";
import { Input } from "@/components/ui/input";
import { fetchAdminCourses, formatDateFa } from "@/lib/admin";
import { buildListHref, parsePage, parsePageSize } from "@/lib/list-params";
import { requireAdminPage } from "@/lib/require-admin";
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
        <DxcFilterBar>
          <DxcFilterField label="جستجو">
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
              className="h-10 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm dark:border-gray-800 dark:bg-transparent"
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
              className="h-10 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm dark:border-gray-800 dark:bg-transparent"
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
              className="h-10 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm dark:border-gray-800 dark:bg-transparent"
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
              className="h-10 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm dark:border-gray-800 dark:bg-transparent"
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
              ]}
            >
              {data.items.map((c) => (
                <DxcRow
                  key={c.id}
                  href={`/courses/${c.id}`}
                  cells={[
                    <LinkBlock
                      key="t"
                      title={c.title}
                      sub={c.slug}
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

function LinkBlock({ title, sub }: { title: string; sub: string }) {
  return (
    <div>
      <p className="font-medium text-gray-800 dark:text-white/90">{title}</p>
      <p className="text-theme-xs text-gray-500 dark:text-gray-400" dir="ltr">
        {sub}
      </p>
    </div>
  );
}