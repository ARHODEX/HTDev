import { Suspense } from "react";
import { AuthShell } from "../../../components/auth-shell";
import { PhoneOtpAuth } from "../../../components/phone-otp-auth";

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <AuthShell
          title="ورود یا عضویت با موبایل"
          subtitle="در حال آماده‌سازی…"
        >
          <p className="disinab__line">لطفاً صبر کنید.</p>
        </AuthShell>
      }
    >
      <PhoneOtpAuth mode="register" />
    </Suspense>
  );
}
