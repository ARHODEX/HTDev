import {
  DxcDataTable,
  DxcErrorState,
  DxcPageHeader,
  DxcPanel,
  DxcRow,
  DxcStatusBadge,
} from "@/components/dxc/page-kit";
import { fetchAdminGateways } from "@/lib/admin";
import {
  credentialsStatusLabel,
  integrationStatusLabel,
} from "@/lib/status-labels";
import { providerLabel } from "@/lib/commerce-shared";
import { requireAdminPage } from "@/lib/require-admin";

export default async function PaymentsPage() {
  await requireAdminPage("/payments");
  const gateways = await fetchAdminGateways();

  return (
    <>
      <DxcPageHeader
        eyebrow="فروش"
        title="درگاه‌های پرداخت"
        description="پیکربندی فنی و نمایش چک‌اوت. ویرایش پیشرفته از API پشتیبانی می‌شود."
      />
      <DxcPanel>
        {!gateways ? (
          <DxcErrorState title="دریافت درگاه‌ها ممکن نشد" />
        ) : (
          <DxcDataTable
            headers={[
              "درگاه",
              "فنی",
              "چک‌اوت",
              "پیش‌فرض",
              "سندباکس",
              "اعتبارنامه",
              "سلامت",
            ]}
          >
            {gateways.map((g) => (
              <DxcRow
                key={g.provider}
                cells={[
                  providerLabel(g.provider),
                  g.technicalEnabled ? "روشن" : "خاموش",
                  g.checkoutVisible ? "نمایش" : "مخفی",
                  g.isDefault ? "بله" : "—",
                  g.sandboxMode ? "بله" : "خیر",
                  credentialsStatusLabel(g.credentialsStatus),
                  g.usableAtCheckout ? (
                    <DxcStatusBadge key="u" status="PUBLISHED" label="قابل خرید" />
                  ) : (
                    integrationStatusLabel(g.integrationStatus ?? "MISSING")
                  ),
                ]}
              />
            ))}
          </DxcDataTable>
        )}
      </DxcPanel>
    </>
  );
}