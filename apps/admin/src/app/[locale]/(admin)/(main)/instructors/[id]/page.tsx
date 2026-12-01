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
  const locale = await getLocale();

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
            {copy(locale, "m972515c439c7")}</DxcLink>
        }
      />
      <DxcPanel title={copy(locale, "m1957bafae19a")}>
        <DxcFactGrid
          facts={[
            {
              label: copy(locale, "m55518965c603"),
              value: (
                <DxcStatusBadge status={instructor.status} label={instructor.status} />
              ),
            },
            { label: copy(locale, "m32398f044b55"), value: instructor.user.displayName },
            { label: copy(locale, "mf1ad423d68cf"), value: instructor.user.email },
            {
              label: copy(locale, "m3806923c4ab9"),
              value:
                instructor.commissionBps != null
                  ? `${(instructor.commissionBps / 100).toFixed(2)}%`
                  : "—",
            },
            {
              label: copy(locale, "mf9a8b9fc0a0e"),
              value: instructor.wallet
                ? formatTomanFa(locale, Number(instructor.wallet.availableToman))
                : "—",
            },
            { label: copy(locale, "mdd82969f5c95"), value: formatDateFa(locale, instructor.createdAt) },
          ]}
        />
      </DxcPanel>
    </>
  );
}