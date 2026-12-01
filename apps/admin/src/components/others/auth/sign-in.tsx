"use client";

import { LocaleSwitch } from "@/components/dxc/locale-switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { translateAdminPayload } from "@/i18n/api-error";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

/**
 * Admin sign-in. Visual shell follows Figma Login 107:8197.
 * Auth stays phone OTP — social login from the kit is not a DXCode flow.
 */
export default function SignIn() {
  const t = useTranslations("auth");
  const locale = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next");
  const safeNext =
    nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")
      ? nextPath
      : "/";
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function requestOtp(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/admin/api/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const body = (await res.json().catch(() => null)) as {
        message?: string;
        code?: string;
        challengeId?: string;
      } | null;
      if (!res.ok) {
        throw new Error(translateAdminPayload(body, locale, t("requestFailed")));
      }
      if (!body?.challengeId) {
        throw new Error(t("missingChallenge"));
      }
      setChallengeId(body.challengeId);
      setStep("otp");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("genericError"));
    } finally {
      setBusy(false);
    }
  }

  async function verifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/admin/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, code, challengeId }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          message?: string;
          code?: string;
        } | null;
        throw new Error(
          translateAdminPayload(body, locale, t("verifyFailed")),
        );
      }
      router.replace(safeNext);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("genericError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      data-node-id="107:8197"
      className="flex min-h-screen w-full items-center justify-center bg-surface-muted px-4 py-8"
    >
      <section
        data-node-id="107:8198"
        className="grid w-full max-w-[1279px] overflow-hidden rounded-[30px] bg-white shadow-[0_0_4px_rgba(0,0,0,0.15)] lg:grid-cols-2 dark:bg-gray-900"
      >
        <div className="flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-[72px]">
          <div className="mb-6 flex justify-end">
            <LocaleSwitch />
          </div>
          <div className="mx-auto w-full max-w-[330px]">
            <h1 className="text-[29px] leading-none font-bold text-black dark:text-white">
              {t("title")}
            </h1>
            <p className="mt-2.5 text-[13px] text-ink-muted">{t("subtitle")}</p>

            {step === "phone" ? (
              <form onSubmit={requestOtp} className="mt-6 space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="phone" className="text-[14px] font-normal text-ink">
                    {t("phone")}
                  </Label>
                  <Input
                    id="phone"
                    dir="ltr"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder={t("phonePlaceholder")}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                  />
                </div>
                {error ? (
                  <p className="text-sm text-error-600">{error}</p>
                ) : null}
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy ? t("busy") : t("sendCode")}
                </Button>
              </form>
            ) : (
              <form onSubmit={verifyOtp} className="mt-6 space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="code" className="text-[14px] font-normal text-ink">
                    {t("code")}
                  </Label>
                  <Input
                    id="code"
                    dir="ltr"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    required
                    className="text-center tracking-[0.35em]"
                  />
                </div>
                {error ? (
                  <p className="text-sm text-error-600">{error}</p>
                ) : null}
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy ? t("busy") : t("signIn")}
                </Button>
                <button
                  type="button"
                  className="w-full text-center text-[14px] text-brand-500"
                  onClick={() => {
                    setStep("phone");
                    setCode("");
                    setError(null);
                  }}
                >
                  {t("changePhone")}
                </button>
              </form>
            )}
          </div>
        </div>

        <div
          data-node-id="107:8199"
          className="relative m-3 hidden min-h-[520px] overflow-hidden rounded-[15px] bg-brand-500 p-10 text-white lg:m-5 lg:block"
        >
          <p className="max-w-[16rem] text-[40px] leading-tight font-bold">
            {t("panelTitle")}
          </p>
          <span className="mt-8 block h-24 w-px bg-white/80" aria-hidden />
          <p className="mt-8 max-w-xs text-lg leading-snug">{t("panelLine")}</p>
          <span className="absolute bottom-10 start-10 h-px w-[70px] bg-white" aria-hidden />
        </div>
      </section>
    </div>
  );
}
