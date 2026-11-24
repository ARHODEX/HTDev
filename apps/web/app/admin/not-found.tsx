import Link from "next/link";
import { AdminPageHeader, AdminSurface } from "../../components/admin/control/primitives";
export default function AdminAccessDenied() {
  return <section className="admin-page">
    <AdminPageHeader title="این بخش در دسترس نیست" description="صفحه پیدا نشد یا مجوز مشاهده آن را ندارید. برای بررسی دسترسی با مالک سامانه هماهنگ کنید." />
    <AdminSurface><Link href="/admin/account" className="dxc-btn">حساب مدیریت</Link> <Link href="/dashboard" className="dxc-btn">حساب کاربری</Link></AdminSurface>
  </section>;
}
