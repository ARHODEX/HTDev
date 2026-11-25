import {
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
  DxcRowActions,
  DxcStatusBadge,
} from "@/components/dxc/page-kit";
import { fetchAdminWithdrawals, formatDateFa, formatTomanFa } from "@/lib/admin";
import { buildListHref, parsePage, parsePageSize } from "@/lib/list-params";
import { requireAdminPage } from "@/lib/require-admin";

export default async function SettlementsPage({
  searchParams,
}: { searchParams: Promise<{ status?: string; page?: string; pageSize?: string }> }) {
  await requireAdminPage("/settlements");
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const pageSize = parsePageSize(sp.pageSize, 20);
  const data = await fetchAdminWithdrawals({ status: sp.status, page, pageSize });
  const filterParams = { status: sp.status, pageSize: String(pageSize) };

  return (
    <>
      <DxcPageHeader
        eyebrow="مالی مدرسان"
        title="تسویه و برداشت"
        description="درخواست‌های برداشت کیف پول مدرس."
      />
      <DxcPanel>
        <DxcFilterBar>
          <DxcFilterField label="وضعیت">
            <select name="status" defaultValue={sp.status ?? ""} className="h-10 w-full rounded-lg border px-3">
              <option value="">همه</option>
              <option value="PENDING">در انتظار</option>
              <option value="APPROVED">تأییدشده</option>
              <option value="PAID">پرداخت‌شده</option>
              <option value="REJECTED">ردشده</option>
            </select>
          </DxcFilterField>
          <input type="hidden" name="page" value="1" />
        </DxcFilterBar>
        {!data ? (
          <DxcErrorState title="دریافت برداشت‌ها ممکن نشد" />
        ) : data.items.length === 0 ? (
          <DxcEmptyState title="درخواستی یافت نشد" />
        ) : (
          <>
            <DxcDataTable
              headers={["مدرس", "مبلغ", "وضعیت", "درخواست", "تسویه", "عملیات"]}
            >
              {data.items.map((w) => (
                <DxcRow
                  key={w.id}
                  href={`/instructors/${w.instructor.id}`}
                  cells={[
                    <div key="n">
                      <p>{w.instructor.publicName}</p>
                      <p className="text-xs text-gray-500">{w.instructor.user.email}</p>
                    </div>,
                    formatTomanFa(w.amountToman),
                    <DxcStatusBadge key="s" status={w.status} label={w.status} />,
                    formatDateFa(w.createdAt),
                    w.settledAt ? formatDateFa(w.settledAt) : "—",
                  ]}
                  actions={
                    <DxcRowActions
                      editHref={`/instructors/${w.instructor.id}`}
                    />
                  }
                />
              ))}
            </DxcDataTable>
            <DxcPagination
              page={data.page}
              totalPages={data.totalPages}
              total={data.total}
              buildHref={(p) => buildListHref("/settlements", filterParams, p)}
            />
          </>
        )}
      </DxcPanel>
    </>
  );
}