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
import { Input } from "@/components/ui/input";
import { fetchAdminOrders, formatDateFa, formatTomanFa } from "@/lib/admin";
import {
  licenseStatusLabel,
  orderStatusLabel,
  providerLabel,
} from "@/lib/commerce-shared";
import { buildListHref, parsePage, parsePageSize } from "@/lib/list-params";
import { requireAdminPage } from "@/lib/require-admin";

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await requireAdminPage("/orders");
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const pageSize = parsePageSize(sp.pageSize, 20);
  const sortDir = sp.sortDir === "asc" ? "asc" : "desc";
  const sortBy = sp.sortBy ?? "createdAt";
  const filterParams = { ...sp, pageSize: String(pageSize), sortBy, sortDir };

  const data = await fetchAdminOrders({
    q: sp.q,
    page,
    pageSize,
    status: sp.status,
    licenseStatus: sp.licenseStatus,
    paymentProvider: sp.paymentProvider,
    from: sp.from,
    to: sp.to,
    sortBy,
    sortDir,
  });

  return (
    <>
      <DxcPageHeader
        eyebrow="فروش"
        title="سفارش‌ها"
        description="وضعیت سفارش از تأیید مالی درگاه و تطبیق اسپات‌پلیر جدا است."
        actions={
          <DxcLink href="/transactions" className="text-sm font-medium text-brand-500">
            تراکنش‌ها
          </DxcLink>
        }
      />
      <DxcPanel>
        <DxcFilterBar>
          <DxcFilterField label="جستجو">
            <Input name="q" defaultValue={sp.q ?? ""} />
          </DxcFilterField>
          <DxcFilterField label="وضعیت">
            <select name="status" defaultValue={sp.status ?? ""} className="h-10 w-full rounded-lg border px-3">
              <option value="">همه</option>
              <option value="PAID">پرداخت‌شده</option>
              <option value="PENDING">در انتظار</option>
              <option value="AWAITING_GATEWAY">در انتظار پرداخت</option>
              <option value="FAILED">ناموفق</option>
              <option value="REFUNDED">بازپرداخت</option>
              <option value="CANCELED">لغوشده</option>
            </select>
          </DxcFilterField>
          <DxcFilterField label="لایسنس">
            <select name="licenseStatus" defaultValue={sp.licenseStatus ?? ""} className="h-10 w-full rounded-lg border px-3">
              <option value="">همه</option>
              <option value="SUCCEEDED">تأییدشده</option>
              <option value="FAILED">ناموفق</option>
              <option value="QUEUED">در صف</option>
            </select>
          </DxcFilterField>
          <DxcFilterField label="درگاه">
            <select name="paymentProvider" defaultValue={sp.paymentProvider ?? ""} className="h-10 w-full rounded-lg border px-3">
              <option value="">همه</option>
              <option value="ZARINPAL">زرین‌پال</option>
              <option value="AQAYE_PARDAKHT">آقای پرداخت</option>
            </select>
          </DxcFilterField>
          <input type="hidden" name="pageSize" value={String(pageSize)} />
          <input type="hidden" name="page" value="1" />
        </DxcFilterBar>
        {!data ? (
          <DxcErrorState title="دریافت سفارش‌ها ممکن نشد" />
        ) : data.items.length === 0 ? (
          <DxcEmptyState title="سفارشی یافت نشد" />
        ) : (
          <>
            <DxcDataTable
              headers={[
                "مشتری",
                "دوره",
                "مبلغ",
                "وضعیت",
                "لایسنس",
                "درگاه",
                "تاریخ",
                "عملیات",
              ]}
            >
              {data.items.map((o) => (
                <DxcRow
                  key={o.id}
                  href={`/orders/${o.id}`}
                  cells={[
                    o.user.displayName,
                    o.course.title,
                    formatTomanFa(o.amountToman),
                    <DxcStatusBadge key="s" status={o.status} label={orderStatusLabel(o.status)} />,
                    o.license ? (
                      <DxcStatusBadge
                        key="l"
                        status={o.license.status}
                        label={licenseStatusLabel(o.license.status)}
                      />
                    ) : (
                      "—"
                    ),
                    providerLabel(o.paymentProvider),
                    formatDateFa(o.createdAt),
                  ]}
                  actions={<DxcRowActions editHref={`/orders/${o.id}`} />}
                />
              ))}
            </DxcDataTable>
            <DxcPagination
              page={data.page}
              totalPages={data.totalPages}
              total={data.total}
              buildHref={(p) => buildListHref("/orders", filterParams, p)}
            />
          </>
        )}
      </DxcPanel>
    </>
  );
}