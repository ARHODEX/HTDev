import Link from "next/link";
import {
  AdminPageHeader,
  AdminSurface,
} from "../../components/admin/control/primitives";

/** Shared access-denied / missing admin route surface (Premium Control). */
export default function AdminAccessDenied() {
  return (
    <section className="admin-page" aria-labelledby="admin-denied-heading">
      <AdminPageHeader
        eyebrow="دسترسی"
        title="این بخش در دسترس نیست"
        description="صفحه پیدا نشد یا مجوز مشاهده آن را ندارید. برای بررسی دسترسی با مالک سامانه هماهنگ کنید."
      />
      <AdminSurface>
        <div className="disinab-admin-rbac__actions">
          <Link href="/admin" className="dxc-btn dxc-btn--primary">
            داشبورد مدیریت
          </Link>
          <Link href="/admin/account" className="dxc-btn">
            حساب مدیریت
          </Link>
          <Link href="/dashboard" className="dxc-btn">
            حساب کاربری
          </Link>
        </div>
      </AdminSurface>
    </section>
  );
}
