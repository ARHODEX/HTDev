/** Client-safe Persian formatters (no next/headers). */

export function formatTomanFa(n: number | null | undefined): string {
  if (n == null) return "دسترسی محدود";
  if (!n) return "۰ هزارتومن";
  const asNumber = Math.round(n);
  if (asNumber >= 1_000_000) {
    const millions = Number((asNumber / 1_000_000).toFixed(3));
    return `${millions.toLocaleString("fa-IR", {
      maximumFractionDigits: 3,
      minimumFractionDigits: 0,
    })} میلیون تومن`;
  }
  return `${Math.round(asNumber / 1000).toLocaleString("fa-IR")} هزارتومن`;
}

export function formatDateFa(iso: string): string {
  try {
    // Fixed calendar + timezone so SSR and client markup stay identical.
    return new Date(iso).toLocaleDateString("fa-IR", {
      year: "numeric",
      month: "short",
      day: "numeric",
      timeZone: "Asia/Tehran",
    });
  } catch {
    return iso;
  }
}
