import { CouponEditorForm } from "@/components/forms/coupon-editor-form";
import {
  DxcActionLink,
  DxcEditorPlate,
  DxcErrorState,
  DxcPageHeader,
} from "@/components/dxc/page-kit";
import { fetchAdminCoupon } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

type Params = Promise<{ id: string }>;

export default async function CouponDetailPage({ params }: { params: Params }) {
  await requireAdminPage("/coupons/[id]");
  const { id } = await params;
  const coupon = await fetchAdminCoupon(id);
  if (!coupon) {
    return (
      <DxcErrorState title="کوپن یافت نشد" description="شناسه نامعتبر یا دسترسی ندارید." />
    );
  }

  return (
    <>
      <DxcPageHeader
        eyebrow="کاتالوگ / تخفیف"
        title={coupon.code}
        description="ویرایش کد تخفیف، نوع، سقف استفاده و وضعیت فعال."
        actions={
          <DxcActionLink href="/coupons" variant="outline" size="sm">
            بازگشت
          </DxcActionLink>
        }
      />
      <DxcEditorPlate
        kicker="تخفیف"
        title="ویرایش کوپن"
        description="مقادیر را در شبکهٔ دو ستونه تنظیم کنید؛ تغییرات با ذخیره اعمال می‌شود."
      >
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
      </DxcEditorPlate>
    </>
  );
}
