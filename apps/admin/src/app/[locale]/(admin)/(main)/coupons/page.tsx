import {
  DxcActionLink,
  DxcDataTable,
  DxcEmptyState,
  DxcErrorState,
  DxcPageHeader,
  DxcPagination,
  DxcPanel,
  DxcRow,
  DxcRowActions,
  DxcStatusBadge,
} from "@/components/dxc/page-kit";
import { fetchAdminCoupons, formatDateFa, formatTomanFa } from "@/lib/admin";
import { buildListHref, parsePage, parsePageSize } from "@/lib/list-params";
import { requireAdminPage } from "@/lib/require-admin";

export default async function CouponsPage({
  searchParams,
}: { searchParams: Promise<{ page?: string; pageSize?: string }> }) {
  await requireAdminPage("/coupons");
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const pageSize = parsePageSize(sp.pageSize, 50);
  const data = await fetchAdminCoupons({ page, pageSize });

  return (
    <>
      <DxcPageHeader
        title="کوپن‌ها"
        actions={
          <DxcActionLink href="/coupons/new">کوپن جدید</DxcActionLink>
        }
      />
      <DxcPanel>
        {!data ? (
          <DxcErrorState title="دریافت کوپن‌ها ممکن نشد" />
        ) : data.items.length === 0 ? (
          <DxcEmptyState title="کوپنی ثبت نشده" />
        ) : (
          <>
            <DxcDataTable
              headers={["کد", "نوع", "مقدار", "استفاده", "اعتبار", "وضعیت", "عملیات"]}
            >
              {data.items.map((c) => (
                <DxcRow
                  key={c.id}
                  href={`/coupons/${c.id}`}
                  cells={[
                    c.code,
                    c.discountType === "PERCENT" ? "درصدی" : "مبلغ",
                    c.discountType === "PERCENT"
                      ? `${(c.percentOff ?? 0).toLocaleString("fa-IR")}٪`
                      : formatTomanFa(c.amountOffToman ?? 0),
                    `${c.redemptionCount}/${c.maxRedemptions ?? "∞"}`,
                    `${c.startsAt ? formatDateFa(c.startsAt) : "—"} → ${c.endsAt ? formatDateFa(c.endsAt) : "—"}`,
                    <DxcStatusBadge key="a" status={c.active ? "PUBLISHED" : "DRAFT"} label={c.active ? "فعال" : "غیرفعال"} />,
                  ]}
                  actions={<DxcRowActions editHref={`/coupons/${c.id}`} />}
                />
              ))}
            </DxcDataTable>
            <DxcPagination
              page={data.page}
              totalPages={data.totalPages}
              total={data.total}
              buildHref={(p) => buildListHref("/coupons", { pageSize: String(pageSize) }, p)}
            />
          </>
        )}
      </DxcPanel>
    </>
  );
}