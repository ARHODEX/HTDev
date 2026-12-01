import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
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
  const locale = await getLocale();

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
            {copy(locale, "m2d742b092403")}</DxcLink>
        }
      />
      <DxcPanel title={copy(locale, "m552ec2350585")}>
        <DxcFactGrid
          facts={[
            {
              label: copy(locale, "m55518965c603"),
              value: (
                <DxcStatusBadge
                  status={session.reviewStatus}
                  label={session.reviewStatus}
                />
              ),
            },
            {
              label: copy(locale, "m053abf8d2b90"),
              value: (
                <DxcLink href={`/courses/${session.course.id}`}>
                  {session.course.title}
                </DxcLink>
              ),
            },
            {
              label: copy(locale, "mbbf6cc38d37a"),
              value: session.submittedByProfile ? (
                <DxcLink href={`/instructors/${session.submittedByProfile.id}`}>
                  {session.submittedByProfile.publicName}
                </DxcLink>
              ) : (
                "—"
              ),
            },
            {
              label: copy(locale, "mf26c55d9f885"),
              value: session.submittedAt ? formatDateFa(locale, session.submittedAt) : "—",
            },
            { label: copy(locale, "m133bc3507ca3"), value: session.summary ?? "—" },
          ]}
        />
        <p className="mt-4 text-sm text-gray-500">
          {copy(locale, "m38b813f32899")}</p>
      </DxcPanel>
    </>
  );
}