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

function instructorStatusLabel(locale: string, status: string): string {
  if (status === "ACTIVE") return copy(locale, "m6f637966671d");
  if (status === "SUSPENDED") return copy(locale, "m303e2749dc14");
  if (status === "DEACTIVATED") return copy(locale, "md9ba41681180");
  return status;
}

export default async function InstructorsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const locale = await getLocale();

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
    <DxcActionLink href="/instructors/new">{copy(locale, "m4c897c36ac5f")}</DxcActionLink>
  ) : null;

  return (
    <>
      <DxcPageHeader
        eyebrow={copy(locale, "m71b466f1ab61")}
        title={copy(locale, "mcb2dd76932b8")}
        description={copy(locale, "m0b394b7b6682")}
        actions={addAction}
      />
      <DxcPanel>
        <DxcFilterBar
          title={copy(locale, "m5e6b6884af86")}
          hint={copy(locale, "mdf6e16e61852")}
          clearHref={hasActiveFilters ? "/instructors" : undefined}
        >
          <DxcFilterField label={copy(locale, "m1fc039e00500")} className="sm:col-span-2 xl:col-span-1">
            <Input
              type="search"
              name="q"
              placeholder={copy(locale, "m9b853f2462f8")}
              defaultValue={sp.q ?? ""}
            />
          </DxcFilterField>
          <DxcFilterField label={copy(locale, "m55518965c603")}>
            <select
              name="status"
              defaultValue={sp.status ?? ""}
              className={filterControlClass}
            >
              <option value="">{copy(locale, "mbf742c5a3d64")}</option>
              <option value="ACTIVE">{copy(locale, "m6f637966671d")}</option>
              <option value="SUSPENDED">{copy(locale, "m303e2749dc14")}</option>
              <option value="DEACTIVATED">{copy(locale, "md9ba41681180")}</option>
            </select>
          </DxcFilterField>
          <DxcFilterField label={copy(locale, "me86892624170")}>
            <select
              name="sortBy"
              defaultValue={sortBy}
              className={filterControlClass}
            >
              <option value="createdAt">{copy(locale, "m66e12db8fdb6")}</option>
              <option value="publicName">{copy(locale, "m45dd06ba40e4")}</option>
              <option value="commissionBps">{copy(locale, "m3806923c4ab9")}</option>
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
            title={copy(locale, "m04376f06fa74")}
            description={copy(locale, "ma6fb46473199")}
          />
        ) : data.items.length === 0 ? (
          <DxcEmptyState
            title={copy(locale, "m4bb622114c7a")}
            description={
              canManage
                ? copy(locale, "m145805960381")
                : hasActiveFilters
                  ? copy(locale, "mf273219e8cb0")
                  : copy(locale, "m2300e83e620c")
            }
            action={
              canManage ? (
                <DxcActionLink href="/instructors/new">
                  {copy(locale, "m4c897c36ac5f")}</DxcActionLink>
              ) : hasActiveFilters ? (
                <DxcActionLink href="/instructors" variant="outline">
                  {copy(locale, "mf1ae1c36336f")}</DxcActionLink>
              ) : undefined
            }
          />
        ) : (
          <>
            <DxcDataTable
              headers={[
                copy(locale, "mbbf6cc38d37a"),
                copy(locale, "m55518965c603"),
                copy(locale, "m3806923c4ab9"),
                copy(locale, "m053abf8d2b90"),
                copy(locale, "m55645b2c6d92"),
                copy(locale, "mdd82969f5c95"),
                copy(locale, "m8d1cc546f412"),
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
                      label={instructorStatusLabel(locale, row.status)}
                    />,
                    row.commissionBps != null
                      ? `${(row.commissionBps / 100).toFixed(2)}%`
                      : "—",
                    row._count.courses.toLocaleString(locale === "en" ? "en-US" : "fa-IR"),
                    row.wallet
                      ? formatTomanFa(locale, Number(row.wallet.availableToman))
                      : "—",
                    formatDateFa(locale, row.createdAt),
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
