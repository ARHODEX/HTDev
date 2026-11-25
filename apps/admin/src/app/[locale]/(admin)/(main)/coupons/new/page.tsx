import { CouponEditorForm } from "@/components/forms/coupon-editor-form";
import {
  DxcActionLink,
  DxcEditorPlate,
  DxcPageHeader,
} from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function NewCouponPage() {
  await requireAdminPage("/coupons/new");
  return (
    <>
      <DxcPageHeader
        eyebrow="کاتالوگ / تخفیف"
        title="کوپن جدید"
        description="ایجاد کد تخفیف با نوع درصدی یا مبلغ ثابت."
        actions={
          <DxcActionLink href="/coupons" variant="outline" size="sm">
            بازگشت
          </DxcActionLink>
        }
      />
      <DxcEditorPlate
        kicker="تخفیف"
        title="مشخصات کوپن"
        description="کد، نوع تخفیف و سقف استفاده را در شبکهٔ دو ستونه وارد کنید."
      >
        <CouponEditorForm />
      </DxcEditorPlate>
    </>
  );
}
