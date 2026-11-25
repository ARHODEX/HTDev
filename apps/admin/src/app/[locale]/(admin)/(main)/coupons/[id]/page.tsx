import { CouponEditorForm } from "@/components/forms/coupon-editor-form";
import { DxcErrorState, DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { fetchAdminCoupon } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

type Params = Promise<{ id: string }>;

export default async function CouponDetailPage({ params }: { params: Params }) {
  await requireAdminPage("/coupons/[id]");
  const { id } = await params;
  const coupon = await fetchAdminCoupon(id);
  if (!coupon) return <DxcErrorState title="کوپن یافت نشد" />;

  return (
    <>
      <DxcPageHeader title={coupon.code} />
      <DxcPanel>
        <CouponEditorForm
          couponId={id}
          initial={{
            code: coupon.code,
            discountType: coupon.discountType,
            percentOff: String(coupon.percentOff ?? ""),
            amountOffToman: String(coupon.amountOffToman ?? ""),
            maxRedemptions: coupon.maxRedemptions != null ? String(coupon.maxRedemptions) : "",
            active: coupon.active,
          }}
        />
      </DxcPanel>
    </>
  );
}