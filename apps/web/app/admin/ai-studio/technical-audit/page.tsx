import Link from "next/link";
import { requireAdminPage } from "../../../../components/admin/require-owner";
import {
  AdminPageHeader,
  AdminPageContainer,
  AdminSurface,
} from "../../../../components/admin/control/primitives";
import { AiStudioTechnicalAuditPanel } from "../../../../components/admin/ai-studio/ai-studio-technical-audit-panel";

export default async function Page() {
  await requireAdminPage("/admin/ai-studio/technical-audit");

  return (
    <AdminPageContainer>
      <AdminPageHeader
        title="ممیزی فنی سئو"
        description="ممیزی هم‌مبدأ با قوانین wave18-v1."
        actions={
          <Link className="button button--ghost" href="/admin/ai-studio/seo-intelligence">
            هوش سئو
          </Link>
        }
      />
      <AdminSurface className="dxc-editor-shell">
        <AiStudioTechnicalAuditPanel />
      </AdminSurface>
    </AdminPageContainer>
  );
}
