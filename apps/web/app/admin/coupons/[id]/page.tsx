import { requireAdminPage } from "../../../../components/admin/require-owner";
import { notFound } from "next/navigation";
import { CouponEditorForm } from "../../../../components/admin/coupon-editor-form";
import {
  AdminPageHeader,
  AdminPageContainer,
  AdminSurface,
} from "../../../../components/admin/control/primitives";
import { fetchAdminCoupon } from "../../../../lib/admin";

type Params = Promise<{ id: string }>;

export default async function EditCouponPage({ params }: { params: Params }) {
  await requireAdminPage("/admin/coupons/[id]");
  const { id } = await params;
  const coupon = await fetchAdminCoupon(id);
  if (!coupon) notFound();

  return (
    <AdminPageContainer>
      <section className="admin-page">
      <AdminPageHeader
        eyebrow="تجارت · Wave 9"
        title={coupon.code}
        description="ویرایش کوپن از GET /admin/coupons/:id — بدون بارگذاری کل فهرست."
      />
      <AdminSurface className="dxc-editor-shell">
        <CouponEditorForm
        couponId={coupon.id}
        initial={{
          code: coupon.code,
          discountType:
            coupon.discountType === "FIXED_TOMAN" ? "FIXED_TOMAN" : "PERCENT",
          percentOff:
            coupon.percentOff != null ? String(coupon.percentOff) : "",
          amountOffToman:
            coupon.amountOffToman != null ? String(coupon.amountOffToman) : "",
          minOrderToman:
            coupon.minOrderToman != null ? String(coupon.minOrderToman) : "",
          maxDiscountToman:
            coupon.maxDiscountToman != null
              ? String(coupon.maxDiscountToman)
              : "",
          maxRedemptions:
            coupon.maxRedemptions != null ? String(coupon.maxRedemptions) : "",
          active: coupon.active,
        }}
      />
      </AdminSurface>
    </section>
    </AdminPageContainer>
  );
}
