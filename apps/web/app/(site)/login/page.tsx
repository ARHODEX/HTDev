import { Suspense } from "react";
import { AuthShell } from "../../../components/auth-shell";
import { PhoneOtpAuth } from "../../../components/phone-otp-auth";

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <AuthShell title="ورود با موبایل" subtitle="در حال آماده‌سازی…">
          <p className="disinab__line">لطفاً صبر کنید.</p>
        </AuthShell>
      }
    >
      <PhoneOtpAuth mode="login" />
    </Suspense>
  );
}
