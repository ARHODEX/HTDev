import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
import {
  DxcFactGrid,
  DxcLink,
  DxcPageHeader,
  DxcPanel,
  DxcStatusBadge,
} from "@/components/dxc/page-kit";
import { requireAdminPage } from "@/lib/require-admin";

export default async function AccountPage() {
  const locale = await getLocale();

  const { user, authz } = await requireAdminPage("/account");

  return (
    <>
      <DxcPageHeader
        eyebrow={copy(locale, "m932deb8bbf4f")}
        title={copy(locale, "m41538205a0c3")}
        description={copy(locale, "m675713b5bc7f")}
        actions={
          <>
            <DxcLink href="/activity" className="text-sm text-brand-500">
              {copy(locale, "mf7dd93ed7d1e")}</DxcLink>
            <DxcLink href="/security" className="text-sm text-brand-500">
              {copy(locale, "ma5b0c55df68c")}</DxcLink>
          </>
        }
      />
      <DxcPanel title={copy(locale, "m88cb25e727fd")}>
        <DxcFactGrid
          facts={[
            {
              label: copy(locale, "m9129ed2aed60"),
              value: (
                <DxcStatusBadge
                  status={authz?.isOwner ? "PUBLISHED" : "DRAFT"}
                  label={authz?.isOwner ? "OWNER" : "STAFF"}
                />
              ),
            },
            { label: copy(locale, "m99c2f82e0cd9"), value: <span dir="ltr">{user.username}</span> },
            {
              label: copy(locale, "mf41bba2f7759"),
              value: (
                <span dir="ltr">
                  {user.phone ?? "—"}
                  {user.phoneVerified ? copy(locale, "m326270122b74") : ""}
                </span>
              ),
            },
            {
              label: copy(locale, "mf1ad423d68cf"),
              value: (
                <span dir="ltr">
                  {user.email || "—"}
                  {user.emailVerified ? copy(locale, "m326270122b74") : ""}
                </span>
              ),
            },
            { label: copy(locale, "macc84041e2e8"), value: <span dir="ltr">{user.id}</span> },
          ]}
        />
      </DxcPanel>
    </>
  );
}