import { requireAdminPage } from "../../../components/admin/require-owner";
import Link from "next/link";
import { Button } from "@zharfa/ui";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminPageHeader,
  AdminStatusIndicator,
  AdminSurface,
  AdminPageContainer,
} from "../../../components/admin/control/primitives";
import {
  AdminDataTable,
  AdminPagination,
  type DataTableColumn,
} from "../../../components/admin/control/data-table";
import { fetchAdminCoupons, formatDateFa, formatTomanFa } from "../../../lib/admin";

type CouponRow = {
  id: string;
  code: string;
  discountType: string;
  percentOff: number | null;
  amountOffToman: number | null;
  maxRedemptions: number | null;
  redemptionCount: number;
  active: boolean;
  startsAt?: string | null;
  endsAt?: string | null;
};

const columns: DataTableColumn<CouponRow>[] = [
  {
    id: "code",
    header: "کد",
    cell: (c) => (
      <Link href={`/admin/coupons/${c.id}`} className="dxc-table__primary">
        {c.code}
      </Link>
    ),
  },
  {
    id: "type",
    header: "نوع",
    cell: (c) => (c.discountType === "PERCENT" ? "درصدی" : "مبلغ ثابت"),
  },
  {
    id: "value",
    header: "مقدار",
    cell: (c) =>
      c.discountType === "PERCENT"
        ? `${(c.percentOff ?? 0).toLocaleString("fa-IR")}٪`
        : formatTomanFa(c.amountOffToman ?? 0),
  },
  {
    id: "usage",
    header: "استفاده",
    cell: (c) =>
      `${c.redemptionCount.toLocaleString("fa-IR")}${
        c.maxRedemptions != null
          ? ` / ${c.maxRedemptions.toLocaleString("fa-IR")}`
          : ""
      }`,
  },
  {
    id: "window",
    header: "اعتبار",
    cell: (c) => (
      <div className="dxc-table__muted">
        {c.startsAt ? formatDateFa(c.startsAt) : "—"}
        {" → "}
        {c.endsAt ? formatDateFa(c.endsAt) : "—"}
      </div>
    ),
  },
  {
    id: "status",
    header: "وضعیت",
    cell: (c) => (
      <span className="dxc-inline-status">
        <AdminStatusIndicator status={c.active ? "ok" : "unknown"} />
        {c.active ? "فعال" : "غیرفعال"}
      </span>
    ),
  },
];

export default async function AdminCouponsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; pageSize?: string; q?: string }>;
}) {
  await requireAdminPage("/admin/coupons");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page || "1") || 1);
  const pageSize = Math.min(100, Math.max(1, Number(sp.pageSize || "50") || 50));
  const data = await fetchAdminCoupons({ page, pageSize, q: sp.q });

  return (
    <AdminPageContainer>
      <section className="admin-page" aria-labelledby="admin-coupons-heading">
      <AdminPageHeader
        eyebrow="فروش و امور مالی · Wave 14"
        title="کوپن‌ها"
        description="کدهای تخفیف با صفحه‌بندی سمت پایگاه‌داده. محاسبهٔ تخفیف چک‌اوت تغییر نکرده است."
        actions={<Button href="/admin/coupons/new">کوپن جدید</Button>}
      />

      <AdminSurface>
        {!data ? (
          <AdminErrorState
            title="دریافت کوپن‌ها ممکن نشد"
            description="API `/admin/coupons` پاسخ نداد."
          />
        ) : (
          <>
            <AdminDataTable
              columns={columns}
              rows={data.items}
              empty={
                <AdminEmptyState
                  title="کوپنی ثبت نشده"
                  description="با «کوپن جدید» شروع کنید."
                />
              }
            />
            <AdminPagination
              page={data.page}
              totalPages={data.totalPages}
              total={data.total}
              buildHref={(p) => {
                const qs = new URLSearchParams();
                if (sp.q) qs.set("q", sp.q);
                qs.set("page", String(p));
                qs.set("pageSize", String(pageSize));
                return `/admin/coupons?${qs.toString()}`;
              }}
            />
          </>
        )}
      </AdminSurface>
    </section>
    </AdminPageContainer>
  );
}
