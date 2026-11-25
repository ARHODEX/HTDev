import { Suspense } from "react";
import SignIn from "@/components/others/auth/sign-in";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "ورود | DXCode Admin",
  description: "ورود با OTP موبایل — نشست zharfa_session",
};

export default function SignInPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">…</div>}>
      <SignIn />
    </Suspense>
  );
}
