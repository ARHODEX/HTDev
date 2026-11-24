import { requireAdminPage } from "../../../../components/admin/require-owner";
import Link from "next/link";
import {
  AdminWorkspaceTabs,
  PATH_CREATE_WORKSPACE_TABS,
} from "../../../../components/admin/admin-workspace-tabs";
import { PathEditorForm } from "../../../../components/admin/path-editor-form";
import {
  AdminPageHeader,
  AdminPageContainer,
  AdminSurface,
} from "../../../../components/admin/control/primitives";

export default async function NewPathPage() {
  await requireAdminPage("/admin/paths/new");
  return (
    <AdminPageContainer>
      <section className="admin-page admin-course-editor-page admin-path-editor-page">
      <AdminPageHeader
        eyebrow="نقشهٔ راه · Wave 10"
        title="ساخت مسیر"
        description="ابتدا مشخصات مسیر را ذخیره کنید؛ بعد گام‌ها را اضافه کنید."
        actions={
          <Link href="/admin/paths" className="dxc-row-actions__btn">
            بازگشت
          </Link>
        }
      />
      <AdminWorkspaceTabs
        tabs={PATH_CREATE_WORKSPACE_TABS}
        ariaLabel="بخش‌های ساخت مسیر"
      >
        <AdminSurface className="dxc-editor-shell">
        <PathEditorForm />
      </AdminSurface>
      </AdminWorkspaceTabs>
    </section>
    </AdminPageContainer>
  );
}
