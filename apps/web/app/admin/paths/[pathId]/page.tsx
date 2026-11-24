import { requireAdminPage } from "../../../../components/admin/require-owner";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Notice } from "@zharfa/ui";
import {
  AdminWorkspaceTabs,
  PATH_WORKSPACE_TABS,
} from "../../../../components/admin/admin-workspace-tabs";
import { PathEditorForm } from "../../../../components/admin/path-editor-form";
import {
  AdminPageHeader,
  AdminPageContainer,
} from "../../../../components/admin/control/primitives";
import { fetchAdminPath } from "../../../../lib/admin";

type Params = Promise<{ pathId: string }>;

export default async function EditPathPage({ params }: { params: Params }) {
  await requireAdminPage("/admin/paths/[pathId]");
  const { pathId } = await params;
  const path = await fetchAdminPath(pathId);
  if (!path) notFound();

  return (
    <AdminPageContainer>
      <section
      className="admin-page admin-course-editor-page admin-path-editor-page"
      aria-labelledby="admin-path-heading"
    >
      <AdminPageHeader
        eyebrow="نقشهٔ راه · Wave 10"
        title={path.title}
        description="محتوا، انتشار، رسانه و گام‌های مسیر را جداگانه مدیریت کنید."
        actions={
          <>
            <Link
              href={`/paths/${path.slug}`}
              className="dxc-row-actions__btn"
              target="_blank"
              rel="noreferrer"
            >
              مشاهده عمومی
            </Link>
            <Link
              href={`/admin/paths/${path.id}/steps/new`}
              className="dxc-row-actions__btn dxc-row-actions__btn--primary"
            >
              گام جدید
            </Link>
            <Link href="/admin/paths" className="dxc-row-actions__btn">
              فهرست
            </Link>
          </>
        }
        meta={
          <div className="admin-course-workspace__meta" aria-label="وضعیت مسیر">
            <Badge status={path.published ? "success" : "pending"}>
              {path.published ? "منتشرشده" : "پیش‌نویس"}
            </Badge>
            <span className="admin-course-workspace__chip">
              {path.steps.length.toLocaleString("fa-IR")} گام
            </span>
            <code className="admin-course-workspace__slug" dir="ltr">
              /paths/{path.slug}
            </code>
          </div>
        }
      />

      <AdminWorkspaceTabs
        tabs={PATH_WORKSPACE_TABS}
        ariaLabel="بخش‌های ویرایش مسیر"
      >
        <PathEditorForm
          pathId={path.id}
          initial={{
            slug: path.slug,
            title: path.title,
            summary: path.summary ?? "",
            description: path.description ?? "",
            coverAsset: path.coverAsset ?? "",
            published: path.published,
            sortOrder: String(path.sortOrder ?? 0),
          }}
        />

        <article
          id="path-section-steps"
          data-tab-panel="steps"
          className="admin-course-workspace__plate admin-panel"
          role="tabpanel"
          aria-labelledby="path-steps-heading"
        >
          <header className="admin-course-workspace__plate-head">
            <span className="admin-course-workspace__index" aria-hidden>
              ۰۴
            </span>
            <div>
              <h2 id="path-steps-heading">گام‌ها / جدول دوره‌ها</h2>
              <p>
                ترتیب گام‌ها و دورهٔ وصل‌شده، ردیف‌های جدول «شماره / نام دوره»
                در نقشهٔ راه عمومی را می‌سازند.
              </p>
            </div>
          </header>

          {path.steps.length === 0 ? (
            <Notice tone="information" title="خالی">
              هنوز گامی ثبت نشده. با «گام جدید» شروع کنید.
            </Notice>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>گام</th>
                    <th>نمایه</th>
                  </tr>
                </thead>
                <tbody>
                  {path.steps.map((step) => (
                    <tr key={step.id}>
                      <td>
                        <Link
                          href={`/admin/paths/${path.id}/steps/${step.id}`}
                          className="admin-table__primary"
                        >
                          {step.sortOrder.toLocaleString("fa-IR")}. {step.title}
                        </Link>
                        <div className="admin-table__muted" dir="ltr">
                          /paths/{path.slug}/{step.slug}
                        </div>
                      </td>
                      <td>
                        <Badge
                          status={step.noIndex ? "information" : "success"}
                        >
                          {step.noIndex ? "خارج از نمایه" : "در نمایه"}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="admin-course-workspace__hero-actions" style={{ marginTop: 16 }}>
            <Link
              href={`/admin/paths/${path.id}/steps/new`}
              className="admin-range__submit"
            >
              گام جدید
            </Link>
          </div>
        </article>
      </AdminWorkspaceTabs>
    </section>
    </AdminPageContainer>
  );
}
