"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { useEffect } from "react";

export function RealtimeRefresh({ intervalMs = 30_000 }: { intervalMs?: number }) {
  const locale = useLocale();

  const router = useRouter();

  useEffect(() => {
    const id = window.setInterval(() => router.refresh(), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs, router]);

  return (
    <Button type="button" size="sm" variant="outline" onClick={() => router.refresh()}>
      {copy(locale, "mfd4a2fb3f18e")}</Button>
  );
}