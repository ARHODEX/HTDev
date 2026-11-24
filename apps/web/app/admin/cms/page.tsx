import { requireAdminPage } from "../../../components/admin/require-owner";
import Link from "next/link";
import { CourseNotesEditor } from "../../../components/admin/course-notes-editor";
import { FooterCmsEditorForm } from "../../../components/admin/footer-cms-editor-form";
import { HomeCmsEditorForm } from "../../../components/admin/home-cms-editor-form";
import { PathsCmsEditorForm } from "../../../components/admin/paths-cms-editor-form";
import {
  AdminErrorState,
  AdminPageHeader,
  AdminSectionHeader,
  AdminSurface,
  AdminPageContainer,
} from "../../../components/admin/control/primitives";
import {
  fetchAdminFooterCms,
  fetchAdminHomeCms,
  fetchAdminPathsCms,
} from "../../../lib/admin";

export default async function AdminCmsPage() {
  await requireAdminPage("/admin/cms");
  const [home, footer, pathsCms] = await Promise.all([
    fetchAdminHomeCms(),
    fetchAdminFooterCms(),
    fetchAdminPathsCms(),
  ]);

  return (
    <AdminPageContainer>
      <section className="admin-page" aria-labelledby="admin-cms-heading">
      <AdminPageHeader
        eyebrow="محتوا · Wave 6"
        title="فضای کاری CMS پرمیوم"
        description="پیکربندی خانه، نقشهٔ راه، هدر/فوتر و نکات خرید. فیلد خالی طبق قواعد فعلی سایت عمومی نمایش داده نمی‌شود."
        actions={
          <>
            <Link href="/" className="dxc-row-actions__btn" target="_blank">
              پیش‌نمایش خانه
            </Link>
            <Link href="/paths" className="dxc-row-actions__btn" target="_blank">
              پیش‌نمایش مسیرها
            </Link>
          </>
        }
      />

      <AdminSurface className="dxc-orders-panel">
        <AdminSectionHeader
          title="صفحهٔ خانه"
          description="هیرو، CTA و اطلاعیه. پیش‌نمایش لینک‌شده تقریبی است و رندر نهایی از قوانین عمومی سایت پیروی می‌کند."
        />
        {!home ? (
          <AdminErrorState
            title="خطا"
            description="خواندن محتوای خانه ممکن نشد."
          />
        ) : (
          <HomeCmsEditorForm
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
      </AdminSurface>

      <AdminSurface className="dxc-orders-panel">
        <AdminSectionHeader
          title="صفحهٔ نقشهٔ راه"
          description="عنوان و متن معرفی بالای /paths. خود مسیرها را از مدیریت مسیرها ویرایش کنید."
        />
        <p className="dxc-page-desc">
          لینک‌ها: <Link href="/paths">/paths</Link> ·{" "}
          <Link href="/admin/paths">مدیریت مسیرها</Link>
        </p>
        {!pathsCms ? (
          <AdminErrorState
            title="خطا"
            description="خواندن محتوای نقشهٔ راه ممکن نشد."
          />
        ) : (
          <PathsCmsEditorForm
            initial={{
              title: pathsCms.title,
              lead: pathsCms.lead ?? "",
              seoTitle: pathsCms.seoTitle ?? "",
              seoDescription: pathsCms.seoDescription ?? "",
            }}
          />
        )}
      </AdminSurface>

      <AdminSurface className="dxc-orders-panel">
        <AdminSectionHeader
          title="هدر و فوتر سایت"
          description="برند، منوی هدر، منوی موبایل، ستون‌های فوتر، دکمه‌های حساب و نماد اعتماد."
        />
        {!footer ? (
          <AdminErrorState
            title="خطا"
            description="خواندن تنظیمات هدر و فوتر ممکن نشد."
          />
        ) : (
          <FooterCmsEditorForm
            initial={{
              brandName: footer.brandName,
              brandTagline: footer.brandTagline,
              brandKicker: footer.brandKicker,
              footerBlurb: footer.footerBlurb,
              headerLinks: footer.headerLinks,
              footerGroups: footer.footerGroups,
              mobileGroups: footer.mobileGroups,
              guestCtaLabel: footer.guestCtaLabel,
              guestCtaHref: footer.guestCtaHref,
              authedCtaLabel: footer.authedCtaLabel,
              authedCtaHref: footer.authedCtaHref,
              showCart: footer.showCart,
              showThemeToggle: footer.showThemeToggle,
              trustsLabel: footer.trustsLabel,
              mobileMenuTitle: footer.mobileMenuTitle,
              mobileMenuLine: footer.mobileMenuLine,
              enamadHtml: footer.enamadHtml ?? "",
              paymentGatewayHtml: footer.paymentGatewayHtml ?? "",
            }}
          />
        )}
      </AdminSurface>

      <AdminSurface className="dxc-orders-panel">
        <CourseNotesEditor
          title="نکات عمومی قبل از خرید"
          hint="این نکات روی همهٔ صفحات دوره نمایش داده می‌شوند. برای نکتهٔ اختصاصی، از ویرایش همان دوره استفاده کنید."
        />
      </AdminSurface>
    </section>
    </AdminPageContainer>
  );
}
