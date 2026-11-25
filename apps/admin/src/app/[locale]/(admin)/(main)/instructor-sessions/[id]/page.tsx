import {
  DxcFactGrid,
  DxcLink,
  DxcPageHeader,
  DxcPanel,
  DxcStatusBadge,
} from "@/components/dxc/page-kit";
import {
  fetchInstructorSessionReviewItem,
  formatDateFa,
} from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";
import { notFound } from "next/navigation";

type Params = Promise<{ id: string }>;

export default async function InstructorSessionDetailPage({
  params,
}: {
  params: Params;
}) {
  await requireAdminPage("/instructor-sessions/[id]");
  const { id } = await params;
  const session = await fetchInstructorSessionReviewItem(id);
  if (!session) notFound();

  return (
    <>
      <DxcPageHeader
        title={session.title}
        actions={
          <DxcLink href="/instructor-sessions" className="text-sm text-brand-500">
            بازگشت به صف
          </DxcLink>
        }
      />
      <DxcPanel title="استودیو بازبینی">
        <DxcFactGrid
          facts={[
            {
              label: "وضعیت",
              value: (
                <DxcStatusBadge
                  status={session.reviewStatus}
                  label={session.reviewStatus}
                />
              ),
            },
            {
              label: "دوره",
              value: (
                <DxcLink href={`/courses/${session.course.id}`}>
                  {session.course.title}
                </DxcLink>
              ),
            },
            {
              label: "مدرس",
              value: session.submittedByProfile ? (
                <DxcLink href={`/instructors/${session.submittedByProfile.id}`}>
                  {session.submittedByProfile.publicName}
                </DxcLink>
              ) : (
                "—"
              ),
            },
            {
              label: "ارسال",
              value: session.submittedAt ? formatDateFa(session.submittedAt) : "—",
            },
            { label: "خلاصه", value: session.summary ?? "—" },
          ]}
        />
        <p className="mt-4 text-sm text-gray-500">
          اقدامات تأیید/رد و استودیو پیشرفته در موج بعدی از وب ادمین پورت می‌شود؛
          داده از API واقعی بارگذاری شده است.
        </p>
      </DxcPanel>
    </>
  );
}