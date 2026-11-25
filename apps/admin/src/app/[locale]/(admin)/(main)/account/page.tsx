import {
  DxcFactGrid,
  DxcLink,
  DxcPageHeader,
  DxcPanel,
  DxcStatusBadge,
} from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function AccountPage() {
  const { user, authz } = await requireAdminPage("/account");

  return (
    <>
      <DxcPageHeader
        eyebrow="حساب مدیریت"
        title="حساب مدیر"
        description="ورود OTP؛ دسترسی بر اساس نقش و مجوزهای جاری."
        actions={
          <>
            <DxcLink href="/activity" className="text-sm text-brand-500">
              فعالیت
            </DxcLink>
            <DxcLink href="/security" className="text-sm text-brand-500">
              امنیت
            </DxcLink>
          </>
        }
      />
      <DxcPanel title="پروفایل">
        <DxcFactGrid
          facts={[
            {
              label: "نقش",
              value: (
                <DxcStatusBadge
                  status={authz?.isOwner ? "PUBLISHED" : "DRAFT"}
                  label={authz?.isOwner ? "OWNER" : "STAFF"}
                />
              ),
            },
            { label: "نام کاربری", value: <span dir="ltr">{user.username}</span> },
            {
              label: "موبایل",
              value: (
                <span dir="ltr">
                  {user.phone ?? "—"}
                  {user.phoneVerified ? " · تأییدشده" : ""}
                </span>
              ),
            },
            {
              label: "ایمیل",
              value: (
                <span dir="ltr">
                  {user.email || "—"}
                  {user.emailVerified ? " · تأییدشده" : ""}
                </span>
              ),
            },
            { label: "شناسه", value: <span dir="ltr">{user.id}</span> },
          ]}
        />
      </DxcPanel>
    </>
  );
}