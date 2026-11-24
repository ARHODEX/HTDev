import Link from "next/link";
import { requireAdminPage } from "../../../../components/admin/require-owner";
import {
  AdminPageHeader,
  AdminPageContainer,
  AdminSurface,
} from "../../../../components/admin/control/primitives";
import { AiStudioStrategyPanel } from "../../../../components/admin/ai-studio/ai-studio-strategy-panel";

export default async function Page() {
  await requireAdminPage("/admin/ai-studio/strategy");

  return (
    <AdminPageContainer>
      <AdminPageHeader
        title="استراتژی میکرولرنینگ"
        description="۳ پیشنهاد هفتگی با تأیید انسانی."
        actions={
          <Link className="button button--ghost" href="/admin/ai-studio/seo-intelligence">
            هوش سئو
          </Link>
        }
      />
      <AdminSurface className="dxc-editor-shell">
        <AiStudioStrategyPanel />
      </AdminSurface>
    </AdminPageContainer>
  );
}
