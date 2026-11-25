"use client";

import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { useEffect } from "react";

export function RealtimeRefresh({ intervalMs = 30_000 }: { intervalMs?: number }) {
  const router = useRouter();

  useEffect(() => {
    const id = window.setInterval(() => router.refresh(), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs, router]);

  return (
    <Button type="button" size="sm" variant="outline" onClick={() => router.refresh()}>
      بازخوانی
    </Button>
  );
}