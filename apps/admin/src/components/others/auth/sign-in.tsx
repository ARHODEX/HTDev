"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { DxCodeMark } from "@/components/dxc/dxcode-brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * DXCode admin sign-in bridge.
 * Uses the same Nest identity OTP endpoints + zharfa_session cookie as apps/web.
 */
export default function SignIn() {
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
      const res = await fetch("/api/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const body = (await res.json().catch(() => null)) as {
        message?: string;
        challengeId?: string;
      } | null;
      if (!res.ok) {
        throw new Error(body?.message || "ارسال کد ناموفق بود");
      }
      if (!body?.challengeId) {
        throw new Error("شناسه درخواست OTP دریافت نشد");
      }
      setChallengeId(body.challengeId);
      setStep("otp");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا");
    } finally {
      setBusy(false);
    }
  }

  async function verifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, code, challengeId }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          message?: string;
        } | null;
        throw new Error(body?.message || "تأیید کد ناموفق بود");
      }
      router.replace(safeNext);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="dxc-glass-theme dxc-signin relative isolate flex min-h-screen w-full flex-1 items-center justify-center overflow-hidden px-4 py-10 sm:px-6">
      <div aria-hidden className="dxc-signin__aura pointer-events-none absolute inset-0" />
      <div aria-hidden className="dxc-signin__grid pointer-events-none absolute inset-0" />
      <div
        aria-hidden
        className="dxc-signin__orb pointer-events-none absolute top-[-6rem] start-1/2 size-[32rem] -translate-x-1/2 rounded-full bg-brand-500/25 blur-3xl dark:bg-brand-400/20"
      />

      <section className="dxc-signin__plate relative z-10 w-full max-w-[28rem] overflow-hidden rounded-[24px] border border-brand-500/20 bg-white/90 shadow-theme-xl backdrop-blur-md dark:border-brand-400/25 dark:bg-[#0c1220]/88 dark:shadow-[0_28px_56px_-20px_rgba(0,0,0,0.65)]">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-l from-transparent via-brand-400/70 to-transparent"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-brand-500/12 to-transparent dark:from-brand-500/18"
        />

        <header className="dxc-signin__brand relative px-6 pt-8 pb-6 text-center sm:px-8 sm:pt-10">
          <div className="mx-auto mb-5 inline-flex">
            <div className="dxc-signin__mark relative">
              <span
                aria-hidden
                className="absolute inset-0 -m-4 rounded-[1.5rem] bg-brand-500/20 blur-2xl dark:bg-brand-400/25"
              />
              <DxCodeMark size={80} className="relative shadow-theme-lg" />
            </div>
          </div>
          <h1
            lang="en"
            dir="ltr"
            className="font-outfit text-[2.6rem] leading-none font-semibold tracking-tight text-gray-950 sm:text-[3rem] dark:text-white"
          >
            DXCode
          </h1>
          <p className="mt-3 text-sm font-medium tracking-wide text-brand-600 dark:text-brand-300">
            پنل مدیریت
          </p>
          <p className="mx-auto mt-2 max-w-[22rem] text-sm leading-relaxed text-gray-500 dark:text-gray-400">
            ورود با OTP موبایل — نشست مشترک با استورفرانت.
          </p>
        </header>

        <div className="relative border-t border-gray-100 px-6 pt-5 pb-6 sm:px-8 sm:pb-8 dark:border-white/8">
          {step === "phone" ? (
            <form onSubmit={requestOtp} className="space-y-4 text-start">
              <div className="space-y-2">
                <Label htmlFor="phone">شماره موبایل</Label>
                <Input
                  id="phone"
                  dir="ltr"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="09xxxxxxxxx"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                  className="text-start tracking-wide"
                />
              </div>
              {error ? (
                <p className="text-sm text-error-600 dark:text-error-400">
                  {error}
                </p>
              ) : null}
              <Button type="submit" size="lg" className="w-full" disabled={busy}>
                {busy ? "…" : "دریافت کد"}
              </Button>
            </form>
          ) : (
            <form onSubmit={verifyOtp} className="space-y-4 text-start">
              <div className="space-y-2">
                <Label htmlFor="code">کد یک‌بارمصرف</Label>
                <Input
                  id="code"
                  dir="ltr"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  required
                  className="text-center text-lg tracking-[0.35em]"
                />
              </div>
              {error ? (
                <p className="text-sm text-error-600 dark:text-error-400">
                  {error}
                </p>
              ) : null}
              <Button type="submit" size="lg" className="w-full" disabled={busy}>
                {busy ? "…" : "ورود"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="w-full"
                onClick={() => {
                  setStep("phone");
                  setCode("");
                  setError(null);
                }}
              >
                تغییر شماره
              </Button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
