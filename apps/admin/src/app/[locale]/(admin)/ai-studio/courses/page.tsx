import { getLocale, getTranslations } from "next-intl/server";
import { copy } from "@/i18n/copy";
import { AiStudioCoursePanel } from "@/components/dxc/ai-studio/ai-studio-course-panel";
import { DxcPageHeader, DxcPanel } from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function Page() {
  const locale = await getLocale();
  const nav = await getTranslations("sidebar.items");

  await requireAdminPage("/ai-studio/courses");
  return (
    <div>
      <DxcPageHeader
        eyebrow={nav("aiStudio")}
        title={copy(locale, "mb4ef2b7e71e9")}
        description={copy(locale, "mc8441129721f")}
      />
      <DxcPanel>
        <AiStudioCoursePanel />
      </DxcPanel>
    </div>
  );
}
