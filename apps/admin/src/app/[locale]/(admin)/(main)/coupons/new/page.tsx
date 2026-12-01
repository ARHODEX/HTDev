import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
import { CouponEditorForm } from "@/components/forms/coupon-editor-form";
import {
  DxcActionLink,
  DxcEditorPlate,
  DxcPageHeader,
} from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function NewCouponPage() {
  const locale = await getLocale();

  await requireAdminPage("/coupons/new");
  return (
    <>
      <DxcPageHeader
        eyebrow={copy(locale, "m511c1774030b")}
        title={copy(locale, "m26d90579cc22")}
        description={copy(locale, "m51cd673152f8")}
        actions={
          <DxcActionLink href="/coupons" variant="outline" size="sm">
            {copy(locale, "m972515c439c7")}</DxcActionLink>
        }
      />
      <DxcEditorPlate
        kicker={copy(locale, "m27a37044dcd7")}
        title={copy(locale, "m7a26d8d38159")}
        description={copy(locale, "m8e39dca2100f")}
      >
        <CouponEditorForm />
      </DxcEditorPlate>
    </>
  );
}
