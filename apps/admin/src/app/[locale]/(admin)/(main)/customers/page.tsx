import { DxcHeaderParamSelect } from "@/components/dxc/header-param-select";
import {
  DxcDataTable,
  DxcEmptyState,
  DxcErrorState,
  DxcFilterBar,
  DxcFilterField,
  DxcPageHeader,
  DxcPagination,
  DxcPanel,
  DxcRoleBadge,
  DxcRow,
  DxcRowActions,
  DxcSortHeader,
} from "@/components/dxc/page-kit";
import { Input } from "@/components/ui/input";
import {
  fetchAdminCustomers,
  formatDateFa,
  formatTomanFa,
} from "@/lib/admin";
import {
  buildListHref,
  buildSortHref,
  parsePage,
  parsePageSize,
} from "@/lib/list-params";
import { requireAdminPage } from "@/lib/require-admin";
import { userRoleLabel } from "@/lib/status-labels";

const CUSTOMER_SORT_KEYS = [
  "createdAt",
  "displayName",
  "paidOrderCount",
  "totalSpendToman",
] as const;

type CustomerSortBy = (typeof CUSTOMER_SORT_KEYS)[number];

/**
 * Customers list sort/filter (Nest AdminCustomersQueryDto):
 * - Server sort: displayName, paidOrderCount, totalSpendToman, createdAt
 * - Server filter: role (STUDENT | INSTRUCTOR | OWNER) + q
 * - Not sortable via API (display-only): تماس (email/phone), عملیات
 *   — no client page-only sort (misleading with server pagination).
 */
export default async function CustomersPage({
  searchParams,
}: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdminPage("/customers");
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const pageSize = parsePageSize(sp.pageSize, 20);
  const sortBy = (
    CUSTOMER_SORT_KEYS as readonly string[]
  ).includes(sp.sortBy ?? "")
    ? (sp.sortBy as CustomerSortBy)
    : "createdAt";
  const sortDir = sp.sortDir === "asc" ? "asc" : "desc";
  const data = await fetchAdminCustomers({
    q: sp.q,
    role: sp.role,
    page,
    pageSize,
    sortBy,
    sortDir,
  });
  const filterParams = {
    ...sp,
    pageSize: String(pageSize),
    sortBy,
    sortDir,
  };

  const sortHref = (column: CustomerSortBy, defaultDir: "asc" | "desc") =>
    buildSortHref("/customers", filterParams, column, sortBy, sortDir, defaultDir);

  return (
    <>
      <DxcPageHeader eyebrow="مشتریان" title="کاربران و مشتریان" />
      <DxcPanel>
        <DxcFilterBar clearHref="/customers">
          <DxcFilterField label="جستجو">
            <Input name="q" defaultValue={sp.q ?? ""} />
          </DxcFilterField>
          <DxcFilterField label="نقش">
            <select
              name="role"
              defaultValue={sp.role ?? ""}
              className="h-10 w-full rounded-lg border px-3"
            >
              <option value="">همه</option>
              <option value="STUDENT">دانشجو</option>
              <option value="INSTRUCTOR">مدرس</option>
              <option value="OWNER">مالک</option>
            </select>
          </DxcFilterField>
          <input type="hidden" name="page" value="1" />
          <input type="hidden" name="pageSize" value={String(pageSize)} />
          <input type="hidden" name="sortBy" value={sortBy} />
          <input type="hidden" name="sortDir" value={sortDir} />
        </DxcFilterBar>
        {!data ? (
          <DxcErrorState title="دریافت مشتریان ممکن نشد" />
        ) : data.items.length === 0 ? (
          <DxcEmptyState title="کاربری یافت نشد" />
        ) : (
          <>
            <DxcDataTable
              headers={[
                <DxcSortHeader
                  key="displayName"
                  label="مشتری"
                  href={sortHref("displayName", "asc")}
                  active={sortBy === "displayName"}
                  direction={sortDir}
                />,
                <DxcHeaderParamSelect
                  key="role"
                  label="نقش"
                  param="role"
                  value={sp.role ?? ""}
                  basePath="/customers"
                  preserveParams={filterParams}
                  options={[
                    { value: "", label: "همه" },
                    { value: "STUDENT", label: "دانشجو" },
                    { value: "INSTRUCTOR", label: "مدرس" },
                    { value: "OWNER", label: "مالک" },
                  ]}
                />,
                "تماس",
                <DxcSortHeader
                  key="paidOrderCount"
                  label="خرید موفق"
                  href={sortHref("paidOrderCount", "desc")}
                  active={sortBy === "paidOrderCount"}
                  direction={sortDir}
                />,
                <DxcSortHeader
                  key="totalSpendToman"
                  label="مجموع خرید"
                  href={sortHref("totalSpendToman", "desc")}
                  active={sortBy === "totalSpendToman"}
                  direction={sortDir}
                />,
                <DxcSortHeader
                  key="createdAt"
                  label="عضویت"
                  href={sortHref("createdAt", "desc")}
                  active={sortBy === "createdAt"}
                  direction={sortDir}
                />,
                "عملیات",
              ]}
            >
              {data.items.map((u) => (
                <DxcRow
                  key={u.id}
                  href={`/customers/${u.id}`}
                  cells={[
                    <div key="n">
                      <p>{u.displayName}</p>
                      <p className="text-xs text-gray-500" dir="ltr">
                        @{u.username}
                      </p>
                    </div>,
                    <DxcRoleBadge
                      key="r"
                      role={u.role}
                      label={userRoleLabel(u.role)}
                    />,
                    u.email || u.phone || "—",
                    u.paidOrderCount.toLocaleString("fa-IR"),
                    formatTomanFa(u.totalSpendToman),
                    formatDateFa(u.createdAt),
                  ]}
                  actions={
                    <DxcRowActions editHref={`/customers/${u.id}`} />
                  }
                />
              ))}
            </DxcDataTable>
            <DxcPagination
              page={data.page}
              totalPages={data.totalPages}
              total={data.total}
              buildHref={(p) => buildListHref("/customers", filterParams, p)}
            />
          </>
        )}
      </DxcPanel>
    </>
  );
}
