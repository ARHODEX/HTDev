import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
import { PaymentGatewaysManager } from "@/components/dxc/payment-gateways-manager";
import {
  DxcActionLink,
  DxcErrorState,
  DxcPageHeader,
} from "@/components/dxc/page-kit";
import { fetchAdminGateways } from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

export default async function PaymentsPage() {
  const locale = await getLocale();

  await requireAdminPage("/payments");
  const gateways = await fetchAdminGateways();

  return (
    <>
      <DxcPageHeader
        eyebrow={copy(locale, "m2d4aba452b6e")}
        title={copy(locale, "m3955d3ba03ce")}
        description={copy(locale, "m5ea011a6884c")}
        actions={
          <DxcActionLink href="/settings" variant="outline" size="sm">
            {copy(locale, "mf6ccc06b3330")}</DxcActionLink>
        }
      />
      {!gateways ? (
        <DxcErrorState
          title={copy(locale, "mc092bbfd6366")}
          description={copy(locale, "mc8b385bf7bcd")}
        />
      ) : (
        <PaymentGatewaysManager gateways={gateways} />
      )}
    </>
  );
}
