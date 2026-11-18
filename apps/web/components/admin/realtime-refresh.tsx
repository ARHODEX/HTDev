"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** Bounded auto-refresh: pauses when tab hidden; stops after maxCycles. */
export function RealtimeRefresh({
  intervalMs = 15000,
  maxCycles = 40,
}: {
  intervalMs?: number;
  maxCycles?: number;
}) {
  const router = useRouter();
  const [seconds, setSeconds] = useState(Math.round(intervalMs / 1000));
  const [cycles, setCycles] = useState(0);
  const stopped = cycles >= maxCycles;

  useEffect(() => {
    if (stopped) return;
    const tick = window.setInterval(() => {
      if (document.visibilityState === "hidden") return;
      setSeconds((prev) => {
        if (prev <= 1) {
          router.refresh();
          setCycles((c) => c + 1);
          return Math.round(intervalMs / 1000);
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(tick);
  }, [intervalMs, router, stopped]);

  return (
    <div className="admin-realtime-refresh">
      <button
        type="button"
        className="admin-range__submit"
        onClick={() => {
          setSeconds(Math.round(intervalMs / 1000));
          setCycles(0);
          router.refresh();
        }}
      >
        نوسازی الان
      </button>
      <span className="admin-realtime-refresh__hint">
        {stopped
          ? "نوسازی خودکار متوقف شد — برای ادامه دکمه را بزنید."
          : `نوسازی خودکار تا ${seconds.toLocaleString("fa-IR")} ثانیه`}
      </span>
    </div>
  );
}
