"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export function RealtimeRefresh({ intervalMs = 15000 }: { intervalMs?: number }) {
  const router = useRouter();
  const [seconds, setSeconds] = useState(Math.round(intervalMs / 1000));

  useEffect(() => {
    const tick = window.setInterval(() => {
      setSeconds((prev) => {
        if (prev <= 1) {
          router.refresh();
          return Math.round(intervalMs / 1000);
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(tick);
  }, [intervalMs, router]);

  return (
    <div className="admin-realtime-refresh">
      <button
        type="button"
        className="admin-range__submit"
        onClick={() => {
          setSeconds(Math.round(intervalMs / 1000));
          router.refresh();
        }}
      >
        نوسازی الان
      </button>
      <span className="admin-realtime-refresh__hint">
        نوسازی خودکار تا {seconds.toLocaleString("fa-IR")} ثانیه
      </span>
    </div>
  );
}
