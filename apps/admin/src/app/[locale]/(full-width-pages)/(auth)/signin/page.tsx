import { copy } from "@/i18n/copy";
import { getLocale } from "next-intl/server";
import { Suspense } from "react";
import SignIn from "@/components/others/auth/sign-in";
import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return {
    title: copy(locale, "m0f5fc054cb0f"),
    description: copy(locale, "m80fbaa511569"),
  };
}

export default function SignInPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">…</div>}>
      <SignIn />
    </Suspense>
  );
}
