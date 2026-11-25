"use client";

import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { authFetch } from "@/lib/api-client";
import { safeNextPath } from "@/lib/safe-path";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";

type Step = "phone" | "code";

export default function SignInFormFields() {
  const router = useRouter();
  const search = useSearchParams();
  const next = safeNextPath(search.get("next"), "/");
  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function requestCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!phone.trim()) {
      setError("شماره موبایل الزامی است.");
      return;
    }
    setLoading(true);
    try {
      const result = await authFetch<{ challengeId: string }>(
        "/api/auth/otp/request",
        {
          method: "POST",
          body: JSON.stringify({ phone: phone.trim() }),
        },
      );
      setChallengeId(result.challengeId);
      setStep("code");
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "ارسال کد تایید ناموفق بود.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!/^[0-9۰-۹٠-٩]{6}$/.test(code)) {
      setError("کد تایید باید ۶ رقم باشد.");
      return;
    }
    setLoading(true);
    try {
      await authFetch("/api/auth/otp/verify", {
        method: "POST",
        body: JSON.stringify({
          phone: phone.trim(),
          challengeId,
          code,
        }),
      });
      router.replace(next);
      router.refresh();
    } catch (verifyError) {
      setError(
        verifyError instanceof Error
          ? verifyError.message
          : "تایید کد ناموفق بود.",
      );
    } finally {
      setLoading(false);
    }
  }

  if (step === "phone") {
    return (
      <form onSubmit={requestCode} className="space-y-5" noValidate>
        <Field>
          <FieldLabel className="mb-1.5 block">
            شماره موبایل <span className="text-red-500">*</span>
          </FieldLabel>
          <Input
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="09xxxxxxxxx"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            dir="ltr"
            className="text-start"
          />
        </Field>
        {error ? (
          <p className="text-sm text-error-500" role="alert">
            {error}
          </p>
        ) : null}
        <Button className="w-full" size="lg" type="submit" disabled={loading}>
          {loading ? "در حال ارسال…" : "دریافت کد یکبارمصرف"}
        </Button>
      </form>
    );
  }

  return (
    <form onSubmit={verifyCode} className="space-y-5" noValidate>
      <Field>
        <FieldLabel className="mb-1.5 block">کد ۶ رقمی</FieldLabel>
        <Input
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          dir="ltr"
          className="text-start tracking-widest"
        />
      </Field>
      {error ? (
        <p className="text-sm text-error-500" role="alert">
          {error}
        </p>
      ) : null}
      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          className="flex-1"
          onClick={() => {
            setStep("phone");
            setCode("");
            setError(null);
          }}
        >
          بازگشت
        </Button>
        <Button className="flex-1" size="lg" type="submit" disabled={loading}>
          {loading ? "در حال ورود…" : "ورود"}
        </Button>
      </div>
    </form>
  );
}