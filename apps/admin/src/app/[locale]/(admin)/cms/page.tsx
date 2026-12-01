import { getLocale } from "next-intl/server";
import { copy } from "@/i18n/copy";
import {
  FooterCmsForm,
  HomeCmsForm,
  PathsCmsForm,
} from "@/components/dxc/cms-forms";
import {
  DxcErrorState,
  DxcPageHeader,
  DxcPanel,
} from "@/components/dxc/page-kit";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import {
  fetchAdminFooterCms,
  fetchAdminHomeCms,
  fetchAdminPathsCms,
} from "@/lib/admin";
import { requireAdminPage } from "@/lib/require-admin";
import { publicWebUrl } from "@/lib/site-url";

export default async function CmsPage() {
  const locale = await getLocale();

  await requireAdminPage("/cms");
  const [home, footer, pathsCms] = await Promise.all([
    fetchAdminHomeCms(),
    fetchAdminFooterCms(),
    fetchAdminPathsCms(),
  ]);
  const web = publicWebUrl();

  return (
    <div>
      <DxcPageHeader
        eyebrow={copy(locale, "m72a133dbd52e")}
        title={copy(locale, "m9de35741fff0")}
        description={copy(locale, "m07a28692bf8e")}
        actions={
          <div className="flex gap-2">
            <a href={web} target="_blank" rel="noreferrer">
              <Button variant="outline" size="sm" type="button">
                {copy(locale, "ma58c22874e4b")}</Button>
            </a>
            <a href={`${web}/paths`} target="_blank" rel="noreferrer">
              <Button variant="outline" size="sm" type="button">
                {copy(locale, "m885333b6f0b3")}</Button>
            </a>
          </div>
        }
      />
      <DxcPanel title={copy(locale, "m7ac92373e9c0")} className="mb-6">
        {!home ? (
          <DxcErrorState title={copy(locale, "mb6f51cadc402")} description={copy(locale, "m0284730a7518")} />
        ) : (
          <HomeCmsForm
            initial={{
              heroEyebrow: home.heroEyebrow ?? "",
              heroTitle: home.heroTitle,
              heroSubtitle: home.heroSubtitle ?? "",
              primaryCtaLabel: home.primaryCtaLabel ?? "",
              primaryCtaHref: home.primaryCtaHref ?? "",
              secondaryCtaLabel: home.secondaryCtaLabel ?? "",
              secondaryCtaHref: home.secondaryCtaHref ?? "",
              announcementEnabled: home.announcementEnabled ?? false,
              announcementText: home.announcementText ?? "",
              announcementHref: home.announcementHref ?? "",
              announcementCtaLabel: home.announcementCtaLabel ?? "",
            }}
          />
        )}
      </DxcPanel>
      <DxcPanel title={copy(locale, "md4a86929c5aa")} className="mb-6">
        <p className="mb-3 text-sm text-gray-500">
          <Link href="/paths" className="text-brand-500">
            {copy(locale, "mf277d37ecc56")}</Link>
        </p>
        {!pathsCms ? (
          <DxcErrorState title={copy(locale, "mb6f51cadc402")} description={copy(locale, "m31e766fc98f7")} />
        ) : (
          <PathsCmsForm
            initial={{
              title: pathsCms.title,
              lead: pathsCms.lead ?? "",
              seoTitle: pathsCms.seoTitle ?? "",
              seoDescription: pathsCms.seoDescription ?? "",
            }}
          />
        )}
      </DxcPanel>
      <DxcPanel title={copy(locale, "mdcf9579e791d")}>
        {!footer ? (
          <DxcErrorState title={copy(locale, "mb6f51cadc402")} description={copy(locale, "m726439b69cd5")} />
        ) : (
          <FooterCmsForm data={footer} />
        )}
      </DxcPanel>
    </div>
  );
}