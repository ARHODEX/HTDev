"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authFetch } from "@/lib/api-client";
import { cn } from "@/utils";

const fieldLabelClass =
  "space-y-1.5 text-sm font-medium text-gray-700 dark:text-gray-200";

const selectClass = cn(
  "dxc-native-select h-11 w-full rounded-[10px] border border-gray-300 bg-white text-sm text-gray-800 shadow-theme-xs outline-hidden transition-colors",
  "focus:border-brand-300 focus:ring-3 focus:ring-brand-500/20",
  "dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:focus:border-brand-500/40",
);

export function CouponEditorForm({
  couponId,
  initial,
}: {
  couponId?: string;
  initial?: Record<string, string | boolean>;
}) {
  const locale = useLocale();

  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setLoading(true);
    setError(null);
    try {
      const body = {
        code: String(form.get("code") || "").trim(),
        discountType: String(form.get("discountType") || "PERCENT"),
        percentOff: Number(form.get("percentOff") || 0) || null,
        amountOffToman: Number(form.get("amountOffToman") || 0) || null,
        maxRedemptions: Number(form.get("maxRedemptions") || 0) || null,
        active: form.get("active") === "on",
      };
      await authFetch(couponId ? `/api/admin/coupons/${couponId}` : "/api/admin/coupons", {
        method: couponId ? "PATCH" : "POST",
        body: JSON.stringify(body),
      });
      router.push("/coupons");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "m9881e46a21c3"));
    } finally {
      setLoading(false);
    }
  }

  const v = (key: string, fallback = "") => String(initial?.[key] ?? fallback);

  return (
    <form className="dxc-editor-form space-y-5" onSubmit={onSubmit}>
      {error ? (
        <p className="rounded-[12px] border border-error-200 bg-error-50 px-3 py-2 text-sm text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400">
          {error}
        </p>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={fieldLabelClass}>
          {copy(locale, "m022863c2faf2")}<Input name="code" defaultValue={v("code")} required dir="ltr" />
        </label>
        <label className={fieldLabelClass}>
          {copy(locale, "m67f7d761f192")}<select
            name="discountType"
            defaultValue={v("discountType", "PERCENT")}
            className={selectClass}
          >
            <option value="PERCENT">{copy(locale, "me0845cf9bf08")}</option>
            <option value="FIXED">{copy(locale, "m98046ae9528e")}</option>
          </select>
        </label>
        <label className={fieldLabelClass}>
          {copy(locale, "m7ba42ab95f13")}<Input name="percentOff" type="number" defaultValue={v("percentOff", "0")} />
        </label>
        <label className={fieldLabelClass}>
          {copy(locale, "mde62f9ca2d12")}<Input
            name="amountOffToman"
            type="number"
            defaultValue={v("amountOffToman", "0")}
          />
        </label>
        <label className={fieldLabelClass}>
          {copy(locale, "m9bbaa1ef46b6")}<Input
            name="maxRedemptions"
            type="number"
            defaultValue={v("maxRedemptions", "")}
          />
        </label>
        <label className="flex items-center gap-2.5 self-end rounded-[12px] border border-gray-200/80 bg-gray-50/80 px-3.5 py-2.5 text-sm font-medium text-gray-700 dark:border-white/8 dark:bg-white/[0.03] dark:text-gray-200">
          <input
            type="checkbox"
            name="active"
            defaultChecked={initial?.active !== false}
            className="size-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500/30 dark:border-gray-600 dark:bg-gray-900"
          />
          {copy(locale, "m6f637966671d")}</label>
      </div>
      <div className="flex flex-wrap gap-2 border-t border-gray-100 pt-5 dark:border-white/8">
        <Button type="submit" size="lg" disabled={loading}>
          {loading ? "…" : couponId ? copy(locale, "m08545fb67811") : copy(locale, "m15802062d864")}
        </Button>
        <Button
          type="button"
          size="lg"
          variant="outline"
          onClick={() => router.push("/coupons")}
        >
          {copy(locale, "m972515c439c7")}</Button>
      </div>
    </form>
  );
}
