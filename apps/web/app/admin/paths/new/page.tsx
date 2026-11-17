import {
  AdminWorkspaceTabs,
  PATH_CREATE_WORKSPACE_TABS,
} from "../../../../components/admin/admin-workspace-tabs";
import { PathEditorForm } from "../../../../components/admin/path-editor-form";

export default function NewPathPage() {
  return (
    <section className="admin-page admin-course-editor-page admin-path-editor-page">
      <header className="admin-course-workspace__hero">
        <div className="admin-course-workspace__hero-copy">
          <p className="admin-page__eyebrow">نقشهٔ راه · مسیر جدید</p>
          <h1 className="admin-page__title">ساخت مسیر</h1>
          <p className="admin-page__subtitle">
            ابتدا مشخصات مسیر را ذخیره کنید؛ بعد می‌توانید گام‌ها را اضافه کنید.
          </p>
        </div>
      </header>
      <AdminWorkspaceTabs
        tabs={PATH_CREATE_WORKSPACE_TABS}
        ariaLabel="بخش‌های ساخت مسیر"
      >
        <PathEditorForm />
      </AdminWorkspaceTabs>
    </section>
  );
}
