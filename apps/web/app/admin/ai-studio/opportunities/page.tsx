import Link from "next/link";
import { requireAdminPage } from "../../../../components/admin/require-owner";
import {
  AdminPageHeader,
  AdminPageContainer,
  AdminSurface,
} from "../../../../components/admin/control/primitives";
import { AiStudioOpportunitiesPanel } from "../../../../components/admin/ai-studio/ai-studio-opportunities-panel";

export default async function AiStudioOpportunitiesPage() {
  await requireAdminPage("/admin/ai-studio/opportunities");

  return (
    <AdminPageContainer>
      <AdminPageHeader
        title="فرصت‌های محتوا"
        description="امتیازدهی شفاف، long-tail، و شواهد رقیب — حجم جستجو بدون منبع تأییدشده UNAVAILABLE است."
        actions={
          <Link className="button button--ghost" href="/admin/ai-studio/competitors">
            هوش رقابتی
          </Link>
        }
      />
      <AdminSurface className="dxc-editor-shell">
        <AiStudioOpportunitiesPanel />
      </AdminSurface>
    </AdminPageContainer>
  );
}
