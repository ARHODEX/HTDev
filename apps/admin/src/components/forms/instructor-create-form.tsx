"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import { useAdminAccess } from "@/components/dxc/admin-access";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { authFetch } from "@/lib/api-client";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

export function InstructorCreateForm() {
  const locale = useLocale();

  const router = useRouter();
  const { can } = useAdminAccess();
  const canManage = can("instructors.manage");
  const canSetCommission = can("settlements.manage");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canManage) return;
    setError(null);
    const form = new FormData(event.currentTarget);
    const phone = String(form.get("phone") ?? "").trim();
    const publicName = String(form.get("publicName") ?? "").trim();
    const commissionRaw = String(form.get("commissionBps") ?? "").trim();
    const commissionBps = commissionRaw ? Number(commissionRaw) : undefined;
    setLoading(true);
    try {
      const created = await authFetch<{ id: string }>("/api/admin/instructors", {
        method: "POST",
        body: JSON.stringify({
          phone,
          publicName,
          bio: String(form.get("bio") ?? "").trim() || null,
          ...(canSetCommission && commissionBps != null && !Number.isNaN(commissionBps)
            ? { commissionBps }
            : {}),
          publicProfileVisible: form.get("publicProfileVisible") === "on",
        }),
      });
      router.push(`/instructors/${created.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "m33e72a7cbdb6"));
    } finally {
      setLoading(false);
    }
  }

  if (!canManage) {
    return (
      <p className="text-sm text-gray-500 dark:text-gray-400" role="status">
        {copy(locale, "m2339bcbc11a2")}</p>
    );
  }

  return (
    <form className="space-y-4" onSubmit={onSubmit}>
      {error ? (
        <p className="rounded-lg border border-error-200 bg-error-50 px-3 py-2 text-sm text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400">
          {error}
        </p>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1.5 text-sm">
          <span className="text-theme-xs font-medium text-gray-600 dark:text-gray-300">
            {copy(locale, "m60d151df8060")}</span>
          <Input
            name="phone"
            required
            placeholder="0912…"
            dir="ltr"
            autoComplete="tel"
          />
        </label>
        <label className="space-y-1.5 text-sm">
          <span className="text-theme-xs font-medium text-gray-600 dark:text-gray-300">
            {copy(locale, "m6e462a136e5f")}</span>
          <Input name="publicName" required placeholder={copy(locale, "mef8778f4d777")} />
        </label>
        <label className="space-y-1.5 text-sm">
          <span className="text-theme-xs font-medium text-gray-600 dark:text-gray-300">
            {copy(locale, "m221e9348b601")}</span>
          <Input
            name="commissionBps"
            type="number"
            min={0}
            max={10000}
            placeholder="9300"
            dir="ltr"
            disabled={!canSetCommission}
          />
          {!canSetCommission ? (
            <span className="text-theme-xs text-gray-400">
              {copy(locale, "m278c6cef860d")}</span>
          ) : null}
        </label>
        <label className="col-span-full space-y-1.5 text-sm">
          <span className="text-theme-xs font-medium text-gray-600 dark:text-gray-300">
            {copy(locale, "m3d374d9b92aa")}</span>
          <Textarea name="bio" rows={3} placeholder={copy(locale, "mcb88f3c1c6e1")} />
        </label>
        <label className="col-span-full flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
          <input
            type="checkbox"
            name="publicProfileVisible"
            className="size-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500/30"
          />
          <span>{copy(locale, "m2da233cca2a3")}</span>
        </label>
      </div>
      <p className="text-theme-xs text-gray-500 dark:text-gray-400">
        {copy(locale, "m513e0187b155")}</p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={loading}>
          {loading ? copy(locale, "m043809bf6111") : copy(locale, "mbaac5b200aa7")}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push("/instructors")}
        >
          {copy(locale, "m972515c439c7")}</Button>
      </div>
    </form>
  );
}
