import { requireAdminPage } from "../../../../components/admin/require-owner";
import Link from "next/link";
import { CouponEditorForm } from "../../../../components/admin/coupon-editor-form";
import {
  AdminPageHeader,
  AdminPageContainer,
  AdminSurface,
} from "../../../../components/admin/control/primitives";

export default async function NewCouponPage() {
  await requireAdminPage("/admin/coupons/new");
  return (
    <AdminPageContainer>
      <section className="admin-page">
      <AdminPageHeader
        eyebrow="تجارت · Wave 10"
        title="کوپن جدید"
        description="منطق تخفیف چک‌اوت بدون تغییر. ذخیره از API موجود انجام می‌شود."
        actions={
          <Link href="/admin/coupons" className="dxc-row-actions__btn">
            بازگشت
          </Link>
        }
      />
      <AdminSurface className="dxc-editor-shell">
        <CouponEditorForm />
      </AdminSurface>
    </section>
    </AdminPageContainer>
  );
}
