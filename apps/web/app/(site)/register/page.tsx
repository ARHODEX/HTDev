import { Suspense } from "react";
import { AuthShell } from "../../../components/auth-shell";
import { PhoneOtpAuth } from "../../../components/phone-otp-auth";

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <AuthShell title="ثبت‌نام دانشجو" subtitle="در حال آماده‌سازی…">
          <p className="dxc-signin__subtitle">لطفاً صبر کنید.</p>
        </AuthShell>
      }
    >
      <PhoneOtpAuth mode="register" />
    </Suspense>
  );
}
