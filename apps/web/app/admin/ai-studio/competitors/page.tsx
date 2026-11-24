import Link from "next/link";
import { requireAdminPage } from "../../../../components/admin/require-owner";
import { AdminPageHeader } from "../../../../components/admin/control/primitives";
import { AiStudioCompetitorsPanel } from "../../../../components/admin/ai-studio/ai-studio-competitors-panel";

export default async function AiStudioCompetitorsPage() {
  await requireAdminPage("/admin/ai-studio/competitors");

  return (
    <div className="admin-stack">
      <AdminPageHeader
        title="هوش رقابتی"
        description="رجیستری رقبا، اسکن عمومی با SSRF، و مقایسهٔ پوشش — بدون متریک ساختگی."
        actions={
          <Link className="button button--ghost" href="/admin/ai-studio">
            Command Center
          </Link>
        }
      />
      <AiStudioCompetitorsPanel />
    </div>
  );
}
