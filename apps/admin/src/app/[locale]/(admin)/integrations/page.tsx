import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
import { GoogleStatusPanel } from "@/components/dxc/google-status-panel";
import { IntegrationsPanel } from "@/components/dxc/integrations-panel";
import { DxcErrorState, DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import {
  fetchAdminIntegrations,
  fetchAiStudioGoogleStatus,
} from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  const locale = await getLocale();

  await requireAdminPage("/integrations");
  const [integrations, google] = await Promise.all([
    fetchAdminIntegrations(),
    fetchAiStudioGoogleStatus(),
  ]);

  return (
    <div className="space-y-6">
      <DxcPageHeader
        eyebrow={copy(locale, "m4151a49b3ab1")}
        title={copy(locale, "madc72a7c049b")}
        description={copy(locale, "mafef3d873227")}
      />

      {!integrations ? (
        <DxcPanel title={copy(locale, "m850d3e4782d6")}>
          <DxcErrorState title={copy(locale, "m39b3693c416d")} />
        </DxcPanel>
      ) : (
        <IntegrationsPanel initial={integrations} />
      )}

      <GoogleStatusPanel data={google} />
    </div>
  );
}
