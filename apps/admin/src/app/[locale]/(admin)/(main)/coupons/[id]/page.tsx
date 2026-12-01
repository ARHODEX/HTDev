import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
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
  const locale = await getLocale();

  await requireAdminPage("/coupons/[id]");
  const { id } = await params;
  const coupon = await fetchAdminCoupon(id);
  if (!coupon) {
    return (
      <DxcErrorState title={copy(locale, "m2e4d8babd2ea")} description={copy(locale, "m55f490de6d96")} />
    );
  }

  return (
    <>
      <DxcPageHeader
        eyebrow={copy(locale, "m511c1774030b")}
        title={coupon.code}
        description={copy(locale, "mdb8bf66faf8c")}
        actions={
          <DxcActionLink href="/coupons" variant="outline" size="sm">
            {copy(locale, "m972515c439c7")}</DxcActionLink>
        }
      />
      <DxcEditorPlate
        kicker={copy(locale, "m27a37044dcd7")}
        title={copy(locale, "mf2524089fdb3")}
        description={copy(locale, "m765d18f36d1a")}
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
