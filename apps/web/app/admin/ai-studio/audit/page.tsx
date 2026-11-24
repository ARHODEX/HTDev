import Link from "next/link";
import { requireAdminPage } from "../../../../components/admin/require-owner";
import {
  AdminPageHeader,
  AdminSectionHeader,
  AdminSurface,
  AdminPageContainer
} from "../../../../components/admin/control/primitives";
import { AiStudioAuditPanel } from "../../../../components/admin/ai-studio/ai-studio-audit-panel";

export default async function AiStudioAuditPage() {
  await requireAdminPage("/admin/ai-studio/audit");
  return (
    <AdminPageContainer>
      <AdminPageHeader
        title="Technical Audit"
        description="ممیزی عمومی فقط‌خواندنی برای SEO و هدرهای امنیتی قابل مشاهده."
        actions={
          <Link className="button button--ghost" href="/admin/ai-studio">
            Command Center
          </Link>
        }
      />
      <AdminSurface>
        <AdminSectionHeader title="یافته‌ها" description="بدون تست تهاجمی." />
        <AiStudioAuditPanel />
      </AdminSurface>
    </AdminPageContainer>
  );
}
