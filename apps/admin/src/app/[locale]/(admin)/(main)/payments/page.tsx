import { PaymentGatewaysManager } from "@/components/dxc/payment-gateways-manager";
import {
  DxcActionLink,
  DxcErrorState,
  DxcPageHeader,
} from "@/components/dxc/page-kit";
import { fetchAdminGateways } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

export default async function PaymentsPage() {
  await requireAdminPage("/payments");
  const gateways = await fetchAdminGateways();

  return (
    <>
      <DxcPageHeader
        eyebrow="فروش"
        title="درگاه‌های پرداخت"
        description="پرچم‌های فنی و چک‌اوت را از همین هاب مدیریت کنید. اعتبارنامه‌ها از env هستند؛ خلاصهٔ SystemConfig در تنظیمات فقط خواندنی است."
        actions={
          <DxcActionLink href="/settings" variant="outline" size="sm">
            تنظیمات سیستم
          </DxcActionLink>
        }
      />
      {!gateways ? (
        <DxcErrorState
          title="دریافت درگاه‌ها ممکن نشد"
          description="API درگاه‌ها پاسخ نداد."
        />
      ) : (
        <PaymentGatewaysManager gateways={gateways} />
      )}
    </>
  );
}
