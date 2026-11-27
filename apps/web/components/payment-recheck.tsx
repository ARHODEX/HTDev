"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@zharfa/ui";
import { authFetch } from "../lib/api-client";

export function PaymentRecheck({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  return <div>
    <Button disabled={busy} onClick={async () => {
      setBusy(true); setMessage("");
      try {
        const result = await authFetch<{ outcome: string }>(`/api/commerce/orders/${encodeURIComponent(orderId)}/recheck`, { method: "POST" });
        if (["paid", "already_paid"].includes(result.outcome)) router.replace(`/payments/success?orderId=${encodeURIComponent(orderId)}`);
        else if (result.outcome === "failed") router.replace(`/payments/failure?orderId=${encodeURIComponent(orderId)}`);
        else setMessage("نتیجه هنوز مشخص نیست. اگر از حساب شما کسر شده، شناسه سفارش را برای پشتیبانی ارسال کنید. دوباره پرداخت نکنید.");
        router.refresh();
      } catch (error) { setMessage(error instanceof Error ? error.message : "بررسی انجام نشد. دوباره پرداخت نکنید."); }
      finally { setBusy(false); }
    }}>{busy ? "در حال بررسی…" : "بررسی دوباره نتیجه پرداخت"}</Button>
    {message ? <p role="status">{message}</p> : null}
  </div>;
}
