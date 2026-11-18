import Link from "next/link";
import { AccountProfileSettings } from "../../../components/account-profile-settings";
import { requireOwner } from "../../../components/admin/require-owner";
import {
  AdminPageHeader,
  AdminSurface,
  AdminStatusIndicator,
} from "../../../components/admin/control/primitives";

export default async function AdminAccountPage() {
  const user = await requireOwner();

  return (
    <section className="admin-page" aria-labelledby="admin-account-heading">
      <AdminPageHeader
        eyebrow="حساب OWNER · Wave 8"
        title="حساب مدیر"
        description="هویت OWNER با OTP. مدیریت چند ادمین یا RBAC در این موج اضافه نشده. رمز عبور جداگانه معرفی نمی‌شود."
        actions={
          <>
            <Link href="/admin/activity" className="dxc-row-actions__btn">
              فعالیت‌های اخیر
            </Link>
            <Link href="/admin/security" className="dxc-row-actions__btn">
              امنیت
            </Link>
          </>
        }
      />

      <AdminSurface className="dxc-orders-panel">
        <dl className="admin-realtime-card__facts">
          <div>
            <dt>نقش</dt>
            <dd>
              <AdminStatusIndicator status="ok" label="OWNER" />
            </dd>
          </div>
          <div>
            <dt>نام کاربری</dt>
            <dd dir="ltr">{user.username}</dd>
          </div>
          <div>
            <dt>موبایل</dt>
            <dd dir="ltr">
              {user.phone ?? "—"}
              {user.phoneVerified ? " · تأییدشده" : ""}
            </dd>
          </div>
          <div>
            <dt>ایمیل</dt>
            <dd dir="ltr">
              {user.email || "—"}
              {user.emailVerified ? " · تأییدشده" : ""}
            </dd>
          </div>
          <div>
            <dt>شناسه</dt>
            <dd dir="ltr">{user.id}</dd>
          </div>
          <div>
            <dt>احراز هویت</dt>
            <dd>OTP موبایل (بدون جریان رمز عبور در این پنل)</dd>
          </div>
        </dl>
      </AdminSurface>

      <AccountProfileSettings user={user} roleLabel="مدیر" />
    </section>
  );
}
