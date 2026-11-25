import {
  FooterCmsForm,
  HomeCmsForm,
  PathsCmsForm,
  footerInitialFromApi,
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
        eyebrow="محتوا"
        title="فضای کاری CMS"
        description="پیکربندی خانه، نقشهٔ راه و هدر/فوتر."
        actions={
          <div className="flex gap-2">
            <a href={web} target="_blank" rel="noreferrer">
              <Button variant="outline" size="sm" type="button">
                پیش‌نمایش خانه
              </Button>
            </a>
            <a href={`${web}/paths`} target="_blank" rel="noreferrer">
              <Button variant="outline" size="sm" type="button">
                پیش‌نمایش مسیرها
              </Button>
            </a>
          </div>
        }
      />
      <DxcPanel title="صفحهٔ خانه" className="mb-6">
        {!home ? (
          <DxcErrorState title="خطا" description="خواندن محتوای خانه ممکن نشد." />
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
      <DxcPanel title="صفحهٔ نقشهٔ راه" className="mb-6">
        <p className="mb-3 text-sm text-gray-500">
          <Link href="/paths" className="text-brand-500">
            مدیریت مسیرها
          </Link>
        </p>
        {!pathsCms ? (
          <DxcErrorState title="خطا" description="خواندن محتوای مسیرها ممکن نشد." />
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
      <DxcPanel title="هدر و فوتر">
        {!footer ? (
          <DxcErrorState title="خطا" description="خواندن فوتر ممکن نشد." />
        ) : (
          <FooterCmsForm initial={footerInitialFromApi(footer)} />
        )}
      </DxcPanel>
    </div>
  );
}