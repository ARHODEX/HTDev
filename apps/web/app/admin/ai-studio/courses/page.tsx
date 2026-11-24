import Link from "next/link";
import { requireAdminPage } from "../../../../components/admin/require-owner";
import {
  AdminPageHeader,
  AdminSectionHeader,
  AdminSurface,
  AdminPageContainer
} from "../../../../components/admin/control/primitives";
import { AiStudioCoursePanel } from "../../../../components/admin/ai-studio/ai-studio-course-panel";

export default async function AiStudioCoursesPage() {
  await requireAdminPage("/admin/ai-studio/courses");

  return (
    <AdminPageContainer>
      <AdminPageHeader
        title="Course Studio"
        description="بریف → تأیید → Curriculum واقعی به‌صورت Draft. قیمت/مدرس جعل نمی‌شود."
        actions={
          <Link className="button button--ghost" href="/admin/ai-studio">
            Command Center
          </Link>
        }
      />
      <AdminSurface>
        <AdminSectionHeader
          title="طراحی دوره"
          description="درس‌ها با reviewStatus=DRAFT و دوره COMING_SOON ذخیره می‌شوند."
        />
        <AiStudioCoursePanel />
      </AdminSurface>
    </AdminPageContainer>
  );
}
