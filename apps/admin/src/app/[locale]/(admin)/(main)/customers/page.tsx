import {
  DxcDataTable,
  DxcEmptyState,
  DxcErrorState,
  DxcFilterBar,
  DxcFilterField,
  DxcPageHeader,
  DxcPagination,
  DxcPanel,
  DxcRow,
  DxcStatusBadge,
} from "@/components/dxc/page-kit";
import { Input } from "@/components/ui/input";
import {
  fetchAdminCustomers,
  formatDateFa,
  formatTomanFa,
} from "@/lib/admin";
import { buildListHref, parsePage, parsePageSize } from "@/lib/list-params";
import { requireAdminPage } from "@/lib/require-admin";

export default async function CustomersPage({
  searchParams,
}: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdminPage("/customers");
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const pageSize = parsePageSize(sp.pageSize, 20);
  const data = await fetchAdminCustomers({
    q: sp.q,
    role: sp.role,
    page,
    pageSize,
    sortBy: sp.sortBy,
    sortDir: sp.sortDir,
  });
  const filterParams = { ...sp, pageSize: String(pageSize) };

  return (
    <>
      <DxcPageHeader eyebrow="مشتریان" title="کاربران و مشتریان" />
      <DxcPanel>
        <DxcFilterBar>
          <DxcFilterField label="جستجو">
            <Input name="q" defaultValue={sp.q ?? ""} />
          </DxcFilterField>
          <DxcFilterField label="نقش">
            <select name="role" defaultValue={sp.role ?? ""} className="h-10 w-full rounded-lg border px-3">
              <option value="">همه</option>
              <option value="STUDENT">دانشجو</option>
              <option value="INSTRUCTOR">مدرس</option>
              <option value="OWNER">OWNER</option>
            </select>
          </DxcFilterField>
          <input type="hidden" name="page" value="1" />
        </DxcFilterBar>
        {!data ? (
          <DxcErrorState title="دریافت مشتریان ممکن نشد" />
        ) : data.items.length === 0 ? (
          <DxcEmptyState title="کاربری یافت نشد" />
        ) : (
          <>
            <DxcDataTable
              headers={["مشتری", "نقش", "تماس", "خرید موفق", "مجموع خرید", "عضویت"]}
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
                    <DxcStatusBadge key="r" status={u.role} label={u.role} />,
                    u.email || u.phone || "—",
                    u.paidOrderCount.toLocaleString("fa-IR"),
                    formatTomanFa(u.totalSpendToman),
                    formatDateFa(u.createdAt),
                  ]}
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