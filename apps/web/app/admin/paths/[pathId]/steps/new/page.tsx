import { requireAdminPage } from "../../../../../../components/admin/require-owner";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Notice } from "@zharfa/ui";
import { PathStepEditorForm } from "../../../../../../components/admin/path-step-editor-form";
import { AdminPageHeader } from "../../../../../../components/admin/control/primitives";
import {
  fetchAdminCourseOptions,
  fetchAdminPath,
} from "../../../../../../lib/admin";

type Params = Promise<{ pathId: string }>;

export default async function NewPathStepPage({ params }: { params: Params }) {
  await requireAdminPage("/admin/paths/[pathId]/steps/new");
  const { pathId } = await params;
  const [path, courseOptions] = await Promise.all([
    fetchAdminPath(pathId),
    fetchAdminCourseOptions(),
  ]);
  if (!path) notFound();
  if (!courseOptions) {
    return (
      <section className="admin-page">
        <Notice tone="error" title="خطا">
          فهرست دوره‌ها بارگذاری نشد؛ امکان انتخاب دوره برای این گام وجود ندارد.
        </Notice>
      </section>
    );
  }

  return (
    <section className="admin-page">
      <AdminPageHeader
        eyebrow={`${path.title} · Wave 10`}
        title="گام جدید"
        description="دورهٔ اختیاری و محتوای گام را ذخیره کنید."
        actions={
          <Link href={`/admin/paths/${path.id}`} className="dxc-row-actions__btn">
            بازگشت به مسیر
          </Link>
        }
      />
      <PathStepEditorForm pathId={path.id} courseOptions={courseOptions} />
    </section>
  );
}
