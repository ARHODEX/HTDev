import { Notice } from "@zharfa/ui";
import { fetchInstructorWallet } from "../../../lib/instructor";

export default async function InstructorWithdrawalsPage() {
  const data = await fetchInstructorWallet();

  return (
    <section className="admin-page">
      <header className="admin-page__header">
        <div>
          <p className="admin-page__eyebrow">استودیو · برداشت</p>
          <h1 className="admin-page__title">برداشت‌ها</h1>
          <p className="admin-page__subtitle">
            درخواست برداشت موجودی را اتمیک رزرو می‌کند. تأیید مالک به‌تنهایی به
            معنی پرداخت نیست — ثبت انتقال بانکی جداگانه لازم است.
          </p>
        </div>
      </header>

      {!data ? (
        <Notice tone="error" title="خطا">
          دریافت اطلاعات ممکن نشد.
        </Notice>
      ) : (
        <Notice tone="information" title="حساب بانکی">
          پس از ثبت حساب بانکی توسط مالک یا از طریق API، می‌توانید از مسیر{" "}
          <code dir="ltr">POST /instructor/me/withdrawals</code> درخواست دهید.
          موجودی قابل برداشت فعلی در صفحه کیف پول نمایش داده می‌شود.
        </Notice>
      )}
    </section>
  );
}
