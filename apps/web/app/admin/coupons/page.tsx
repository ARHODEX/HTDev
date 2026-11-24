import { requireAdminPage } from "../../../components/admin/require-owner";
import Link from "next/link";
import { Button } from "@zharfa/ui";
import { AdminListCapNotice } from "../../../components/admin/control/list-cap-notice";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminPageHeader,
  AdminStatusIndicator,
  AdminSurface,
} from "../../../components/admin/control/primitives";
import {
  AdminDataTable,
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

export default async function AdminCouponsPage() {
  await requireAdminPage("/admin/coupons");
  const data = await fetchAdminCoupons();

  return (
    <section className="admin-page" aria-labelledby="admin-coupons-heading">
      <AdminPageHeader
        eyebrow="فروش و امور مالی"
        title="کوپن‌ها"
        description="کدهای تخفیف واقعی با منطق چک‌اوت موجود. محاسبهٔ تخفیف در این موج تغییر نکرده است."
        actions={<Button href="/admin/coupons/new">کوپن جدید</Button>}
      />

      <AdminSurface>
        {!data ? (
          <AdminErrorState
            title="دریافت کوپن‌ها ممکن نشد"
            description="API `/admin/coupons` پاسخ نداد."
          />
        ) : data.length === 0 ? (
          <AdminEmptyState
            title="کوپنی ثبت نشده"
            description="با «کوپن جدید» شروع کنید."
          />
        ) : (
          <>
            <AdminListCapNotice loaded={data.length} cap={500} noun="کوپن" />
            <AdminDataTable columns={columns} rows={data} />
          </>
        )}
      </AdminSurface>
    </section>
  );
}
