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
  fetchAdminInstructors,
  formatDateFa,
  formatTomanFa,
} from "@/lib/admin";
import { buildListHref, parsePage, parsePageSize } from "@/lib/list-params";
import { requireAdminPage } from "@/lib/require-admin";

export default async function InstructorsPage({
  searchParams,
}: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdminPage("/instructors");
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const pageSize = parsePageSize(sp.pageSize, 20);
  const data = await fetchAdminInstructors({
    q: sp.q,
    status: sp.status,
    page,
    pageSize,
  });
  const filterParams = { ...sp, pageSize: String(pageSize) };

  return (
    <>
      <DxcPageHeader eyebrow="آموزش" title="مدرسان" />
      <DxcPanel>
        <DxcFilterBar>
          <DxcFilterField label="جستجو">
            <Input name="q" defaultValue={sp.q ?? ""} />
          </DxcFilterField>
          <DxcFilterField label="وضعیت">
            <select name="status" defaultValue={sp.status ?? ""} className="h-10 w-full rounded-lg border px-3">
              <option value="">همه</option>
              <option value="ACTIVE">فعال</option>
              <option value="SUSPENDED">معلق</option>
            </select>
          </DxcFilterField>
          <input type="hidden" name="page" value="1" />
        </DxcFilterBar>
        {!data ? (
          <DxcErrorState title="دریافت مدرسان ممکن نشد" />
        ) : data.items.length === 0 ? (
          <DxcEmptyState title="مدرسی یافت نشد" />
        ) : (
          <>
            <DxcDataTable
              headers={["مدرس", "وضعیت", "کمیسیون", "دوره", "موجودی", "عضویت"]}
            >
              {data.items.map((row) => (
                <DxcRow
                  key={row.id}
                  href={`/instructors/${row.id}`}
                  cells={[
                    <div key="n">
                      <p>{row.publicName}</p>
                      <p className="text-xs text-gray-500" dir="ltr">
                        {row.user.phone ?? row.user.email}
                      </p>
                    </div>,
                    <DxcStatusBadge key="s" status={row.status} label={row.status} />,
                    row.commissionBps != null
                      ? `${(row.commissionBps / 100).toFixed(2)}%`
                      : "—",
                    row._count.courses.toLocaleString("fa-IR"),
                    row.wallet
                      ? formatTomanFa(Number(row.wallet.availableToman))
                      : "—",
                    formatDateFa(row.createdAt),
                  ]}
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