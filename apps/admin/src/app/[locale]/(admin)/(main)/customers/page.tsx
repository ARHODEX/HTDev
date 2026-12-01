import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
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

/* Localized copy lives in the message catalog. */
export default async function CustomersPage({
  searchParams,
}: { searchParams: Promise<Record<string, string | undefined>> }) {
  const locale = await getLocale();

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
      <DxcPageHeader eyebrow={copy(locale, "m1e5f08c7c464")} title={copy(locale, "mc01068f35fb6")} />
      <DxcPanel>
        <DxcFilterBar clearHref="/customers">
          <DxcFilterField label={copy(locale, "m1fc039e00500")}>
            <Input name="q" defaultValue={sp.q ?? ""} />
          </DxcFilterField>
          <DxcFilterField label={copy(locale, "m9129ed2aed60")}>
            <select
              name="role"
              defaultValue={sp.role ?? ""}
              className="h-10 w-full rounded-lg border px-3"
            >
              <option value="">{copy(locale, "mbf742c5a3d64")}</option>
              <option value="STUDENT">{copy(locale, "m066cfc955e3f")}</option>
              <option value="INSTRUCTOR">{copy(locale, "mbbf6cc38d37a")}</option>
              <option value="OWNER">{copy(locale, "m491582910d05")}</option>
            </select>
          </DxcFilterField>
          <input type="hidden" name="page" value="1" />
          <input type="hidden" name="pageSize" value={String(pageSize)} />
          <input type="hidden" name="sortBy" value={sortBy} />
          <input type="hidden" name="sortDir" value={sortDir} />
        </DxcFilterBar>
        {!data ? (
          <DxcErrorState title={copy(locale, "m346b8555c8ba")} />
        ) : data.items.length === 0 ? (
          <DxcEmptyState title={copy(locale, "m241064b7a4ec")} />
        ) : (
          <>
            <DxcDataTable
              headers={[
                <DxcSortHeader
                  key="displayName"
                  label={copy(locale, "m01266d478225")}
                  href={sortHref("displayName", "asc")}
                  active={sortBy === "displayName"}
                  direction={sortDir}
                />,
                <DxcHeaderParamSelect
                  key="role"
                  label={copy(locale, "m9129ed2aed60")}
                  param="role"
                  value={sp.role ?? ""}
                  basePath="/customers"
                  preserveParams={filterParams}
                  options={[
                    { value: "", label: copy(locale, "mbf742c5a3d64") },
                    { value: "STUDENT", label: copy(locale, "m066cfc955e3f") },
                    { value: "INSTRUCTOR", label: copy(locale, "mbbf6cc38d37a") },
                    { value: "OWNER", label: copy(locale, "m491582910d05") },
                  ]}
                />,
                copy(locale, "m680852829461"),
                <DxcSortHeader
                  key="paidOrderCount"
                  label={copy(locale, "m12349d90cb11")}
                  href={sortHref("paidOrderCount", "desc")}
                  active={sortBy === "paidOrderCount"}
                  direction={sortDir}
                />,
                <DxcSortHeader
                  key="totalSpendToman"
                  label={copy(locale, "m8d700d945e54")}
                  href={sortHref("totalSpendToman", "desc")}
                  active={sortBy === "totalSpendToman"}
                  direction={sortDir}
                />,
                <DxcSortHeader
                  key="createdAt"
                  label={copy(locale, "mdd82969f5c95")}
                  href={sortHref("createdAt", "desc")}
                  active={sortBy === "createdAt"}
                  direction={sortDir}
                />,
                copy(locale, "m8d1cc546f412"),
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
                      label={userRoleLabel(locale, u.role)}
                    />,
                    u.email || u.phone || "—",
                    u.paidOrderCount.toLocaleString(locale === "en" ? "en-US" : "fa-IR"),
                    formatTomanFa(locale, u.totalSpendToman),
                    formatDateFa(locale, u.createdAt),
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
