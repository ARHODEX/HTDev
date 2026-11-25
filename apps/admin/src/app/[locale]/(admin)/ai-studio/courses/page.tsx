import { AiStudioCoursePanel } from "@/components/dxc/ai-studio/ai-studio-course-panel";
import { DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  await requireAdminPage("/ai-studio/courses");
  return (
    <div>
      <DxcPageHeader
        eyebrow="AI Studio"
        title="تولید دوره"
        description="گردش‌کار واقعی روی Nest — تأیید انسانی قبل از انتشار."
      />
      <DxcPanel>
        <AiStudioCoursePanel />
      </DxcPanel>
    </div>
  );
}
