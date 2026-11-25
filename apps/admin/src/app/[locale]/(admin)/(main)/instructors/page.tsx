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
import {
  fetchAdminInstructors,
  formatDateFa,
  formatTomanFa,
} from "@/lib/admin";
import { buildListHref, parsePage, parsePageSize } from "@/lib/list-params";
import { requireAdminPage, type AdminPrincipal } from "@/lib/require-admin";

function principalCan(principal: AdminPrincipal, permission: string): boolean {
  if (principal.user.role === "OWNER" || principal.authz?.isOwner) return true;
  const perms = principal.authz?.permissions ?? [];
  return perms.includes("*") || perms.includes(permission);
}

function instructorStatusLabel(status: string): string {
  if (status === "ACTIVE") return "فعال";
  if (status === "SUSPENDED") return "معلق";
  if (status === "DEACTIVATED") return "غیرفعال";
  return status;
}

export default async function InstructorsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const principal = await requireAdminPage("/instructors");
  const canManage = principalCan(principal, "instructors.manage");
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const pageSize = parsePageSize(sp.pageSize, 20);
  const sortBy = (
    ["createdAt", "publicName", "commissionBps"] as const
  ).includes(sp.sortBy as never)
    ? (sp.sortBy as "createdAt" | "publicName" | "commissionBps")
    : "createdAt";
  const sortDir = sp.sortDir === "asc" ? "asc" : "desc";

  const data = await fetchAdminInstructors({
    q: sp.q,
    status: sp.status,
    page,
    pageSize,
    sortBy,
    sortDir,
  });

  const filterParams = {
    q: sp.q,
    status: sp.status,
    sortBy,
    sortDir,
    pageSize: String(pageSize),
  };

  const hasActiveFilters = Boolean(
    sp.q || sp.status || sp.sortBy || sp.sortDir,
  );

  const addAction = canManage ? (
    <DxcActionLink href="/instructors/new">افزودن مدرس</DxcActionLink>
  ) : null;

  return (
    <>
      <DxcPageHeader
        eyebrow="آموزش"
        title="مدرسان"
        description="دایرکتوری عملیاتی مدرسان با جستجو، فیلتر وضعیت و مرتب‌سازی سمت سرور."
        actions={addAction}
      />
      <DxcPanel>
        <DxcFilterBar
          title="فیلتر و مرتب‌سازی"
          hint="جستجو بر اساس نام عمومی، موبایل یا ایمیل"
          clearHref={hasActiveFilters ? "/instructors" : undefined}
        >
          <DxcFilterField label="جستجو" className="sm:col-span-2 xl:col-span-1">
            <Input
              type="search"
              name="q"
              placeholder="نام، موبایل یا ایمیل…"
              defaultValue={sp.q ?? ""}
            />
          </DxcFilterField>
          <DxcFilterField label="وضعیت">
            <select
              name="status"
              defaultValue={sp.status ?? ""}
              className={filterControlClass}
            >
              <option value="">همه</option>
              <option value="ACTIVE">فعال</option>
              <option value="SUSPENDED">معلق</option>
              <option value="DEACTIVATED">غیرفعال</option>
            </select>
          </DxcFilterField>
          <DxcFilterField label="مرتب‌سازی">
            <select
              name="sortBy"
              defaultValue={sortBy}
              className={filterControlClass}
            >
              <option value="createdAt">تاریخ عضویت</option>
              <option value="publicName">نام</option>
              <option value="commissionBps">کمیسیون</option>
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
            title="دریافت مدرسان ممکن نشد"
            description="API مدرسان پاسخ نداد. نشست یا سرویس API را بررسی کنید."
          />
        ) : data.items.length === 0 ? (
          <DxcEmptyState
            title="مدرسی یافت نشد"
            description={
              canManage
                ? "هنوز مدرسی ثبت نشده یا فیلتر فعلی نتیجه‌ای ندارد. می‌توانید مدرس جدید اضافه کنید."
                : hasActiveFilters
                  ? "با فیلتر فعلی مدرسی پیدا نشد. فیلتر را پاک کنید یا عبارت دیگری جستجو کنید."
                  : "مدرسی برای نمایش وجود ندارد."
            }
            action={
              canManage ? (
                <DxcActionLink href="/instructors/new">
                  افزودن مدرس
                </DxcActionLink>
              ) : hasActiveFilters ? (
                <DxcActionLink href="/instructors" variant="outline">
                  پاک‌سازی فیلتر
                </DxcActionLink>
              ) : undefined
            }
          />
        ) : (
          <>
            <DxcDataTable
              headers={[
                "مدرس",
                "وضعیت",
                "کمیسیون",
                "دوره",
                "موجودی",
                "عضویت",
                "عملیات",
              ]}
            >
              {data.items.map((row) => (
                <DxcRow
                  key={row.id}
                  href={`/instructors/${row.id}`}
                  cells={[
                    <div key="n" className="min-w-0">
                      <p className="truncate font-medium text-gray-800 dark:text-white/90">
                        {row.publicName}
                      </p>
                      <p
                        className="truncate text-theme-xs text-gray-500 dark:text-gray-400"
                        dir="ltr"
                      >
                        {row.user.phone ?? row.user.email ?? row.user.username}
                      </p>
                    </div>,
                    <DxcStatusBadge
                      key="s"
                      status={row.status}
                      label={instructorStatusLabel(row.status)}
                    />,
                    row.commissionBps != null
                      ? `${(row.commissionBps / 100).toFixed(2)}%`
                      : "—",
                    row._count.courses.toLocaleString("fa-IR"),
                    row.wallet
                      ? formatTomanFa(Number(row.wallet.availableToman))
                      : "—",
                    formatDateFa(row.createdAt),
                  ]}
                  actions={
                    <DxcRowActions editHref={`/instructors/${row.id}`} />
                  }
                />
              ))}
            </DxcDataTable>
            <DxcPagination
              page={data.page}
              totalPages={data.totalPages}
              total={data.total}
              buildHref={(p) => buildListHref("/instructors", filterParams, p)}
            />
          </>
        )}
      </DxcPanel>
    </>
  );
}
