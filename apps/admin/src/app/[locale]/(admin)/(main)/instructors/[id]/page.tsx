import {
  DxcFactGrid,
  DxcLink,
  DxcPageHeader,
  DxcPanel,
  DxcStatusBadge,
} from "@/components/dxc/page-kit";
import {
  fetchAdminInstructor,
  formatDateFa,
  formatTomanFa,
} from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";
import { notFound } from "next/navigation";

type Params = Promise<{ id: string }>;

export default async function InstructorDetailPage({
  params,
}: {
  params: Params;
}) {
  await requireAdminPage("/instructors/[id]");
  const { id } = await params;
  const raw = await fetchAdminInstructor(id);
  if (!raw) notFound();
  const instructor = raw as {
    publicName: string;
    status: string;
    commissionBps: number | null;
    createdAt: string;
    user: { displayName: string; email: string };
    wallet?: { availableToman: number | string } | null;
  };

  return (
    <>
      <DxcPageHeader
        title={instructor.publicName}
        actions={
          <DxcLink href="/instructors" className="text-sm text-brand-500">
            بازگشت
          </DxcLink>
        }
      />
      <DxcPanel title="پروفایل مدرس">
        <DxcFactGrid
          facts={[
            {
              label: "وضعیت",
              value: (
                <DxcStatusBadge status={instructor.status} label={instructor.status} />
              ),
            },
            { label: "کاربر", value: instructor.user.displayName },
            { label: "ایمیل", value: instructor.user.email },
            {
              label: "کمیسیون",
              value:
                instructor.commissionBps != null
                  ? `${(instructor.commissionBps / 100).toFixed(2)}%`
                  : "—",
            },
            {
              label: "موجودی قابل برداشت",
              value: instructor.wallet
                ? formatTomanFa(Number(instructor.wallet.availableToman))
                : "—",
            },
            { label: "عضویت", value: formatDateFa(instructor.createdAt) },
          ]}
        />
      </DxcPanel>
    </>
  );
}