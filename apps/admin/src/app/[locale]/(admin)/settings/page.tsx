import { copy } from "@/i18n/copy";
import { SystemSettingsCenter } from "@/components/dxc/settings/system-settings-center";
import {
  DxcButton,
  DxcLink,
  DxcPageHeader,
} from "@/components/dxc/page-kit";
import { getTranslations, getLocale } from "next-intl/server";
import { requireAdminPage } from "@/lib/require-admin";

export default async function SettingsPage() {
  const locale = await getLocale();

  await requireAdminPage("/settings");
  const t = await getTranslations("ops");

  return (
    <div>
      <DxcPageHeader
        eyebrow={copy(locale, "m483ec0ff5bc1")}
        title={t("settingsTitle")}
        description={t("settingsDescription")}
        actions={
          <>
            <DxcLink href="/integrations">
              <DxcButton size="sm" variant="outline">
                {copy(locale, "madc72a7c049b")}</DxcButton>
            </DxcLink>
            <DxcLink href="/payments">
              <DxcButton size="sm" variant="outline">
                {copy(locale, "md320be501c4f")}</DxcButton>
            </DxcLink>
            <DxcLink href="/security">
              <DxcButton size="sm" variant="outline">
                {copy(locale, "ma5b0c55df68c")}</DxcButton>
            </DxcLink>
          </>
        }
      />
      <SystemSettingsCenter />
    </div>
  );
}
