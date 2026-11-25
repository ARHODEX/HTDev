"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authFetch } from "@/lib/api-client";

export function CouponEditorForm({
  couponId,
  initial,
}: {
  couponId?: string;
  initial?: Record<string, string | boolean>;
}) {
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
      setError(err instanceof Error ? err.message : "ذخیره کوپن ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }

  const v = (key: string, fallback = "") => String(initial?.[key] ?? fallback);

  return (
    <form className="grid max-w-xl gap-4" onSubmit={onSubmit}>
      {error ? <p className="text-sm text-error-600">{error}</p> : null}
      <label className="text-sm">
        کد
        <Input name="code" defaultValue={v("code")} required className="mt-1" dir="ltr" />
      </label>
      <label className="text-sm">
        نوع تخفیف
        <select name="discountType" defaultValue={v("discountType", "PERCENT")} className="mt-1 h-10 w-full rounded-lg border px-3">
          <option value="PERCENT">درصدی</option>
          <option value="FIXED">مبلغ ثابت</option>
        </select>
      </label>
      <label className="text-sm">
        درصد
        <Input name="percentOff" type="number" defaultValue={v("percentOff", "0")} className="mt-1" />
      </label>
      <label className="text-sm">
        مبلغ (تومان)
        <Input name="amountOffToman" type="number" defaultValue={v("amountOffToman", "0")} className="mt-1" />
      </label>
      <label className="text-sm">
        سقف استفاده
        <Input name="maxRedemptions" type="number" defaultValue={v("maxRedemptions", "")} className="mt-1" />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="active" defaultChecked={initial?.active !== false} />
        فعال
      </label>
      <Button type="submit" disabled={loading}>
        ذخیره
      </Button>
    </form>
  );
}