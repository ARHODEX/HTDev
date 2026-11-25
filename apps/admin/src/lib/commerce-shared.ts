export function orderStatusLabel(status: string): string {
  switch (status) {
    case "PENDING":
      return "در انتظار";
    case "AWAITING_GATEWAY":
      return "در انتظار پرداخت";
    case "PAID":
      return "پرداخت‌شده";
    case "FAILED":
      return "ناموفق";
    case "CANCELED":
      return "لغوشده";
    case "REFUNDED":
      return "بازپرداخت (ادمین)";
    default:
      return status;
  }
}

export function providerLabel(provider: string | null): string {
  if (provider === "ZARINPAL") return "زرین‌پال";
  if (provider === "AQAYE_PARDAKHT") return "آقای پرداخت";
  return provider ?? "—";
}

export function licenseStatusLabel(status: string): string {
  switch (status) {
    case "QUEUED":
      return "در صف";
    case "IN_PROGRESS":
      return "در حال صدور";
    case "SUCCEEDED":
      return "تأییدشده";
    case "PENDING":
      return "در انتظار";
    case "FAILED":
      return "ناموفق";
    default:
      return status;
  }
}