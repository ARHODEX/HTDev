import { CouponEditorForm } from "@/components/forms/coupon-editor-form";
import { DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function NewCouponPage() {
  await requireAdminPage("/coupons/new");
  return (
    <>
      <DxcPageHeader title="کوپن جدید" />
      <DxcPanel>
        <CouponEditorForm />
      </DxcPanel>
    </>
  );
}