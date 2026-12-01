import faMoney from "../messages/slices/money.fa.json";
import enMoney from "../messages/slices/money.en.json";

function money(locale: string) {
  return locale === "en" ? enMoney : faMoney;
}

function localeTag(locale: string) {
  return locale === "en" ? "en-US" : "fa-IR";
}

/** Client-safe toman formatter. The unit words live in the message catalog. */
export function formatTomanFa(
  locale: string,
  n: number | null | undefined,
): string {
  const units = money(locale);
  const tag = localeTag(locale);
  if (n == null) return units.restricted;
  if (!n) return units.zero;
  const asNumber = Math.round(n);
  if (asNumber >= 1_000_000) {
    const millions = Number((asNumber / 1_000_000).toFixed(3));
    const amount = millions.toLocaleString(tag, {
      maximumFractionDigits: 3,
      minimumFractionDigits: 0,
    });
    return units.millions.replaceAll("{amount}", amount);
  }
  const amount = Math.round(asNumber / 1000).toLocaleString(tag);
  return units.thousands.replaceAll("{amount}", amount);
}

/** Short axis label: day + month, no year, so a 30-day chart does not collide. */
export function formatAxisDateFa(locale: string, iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(localeTag(locale), {
      month: "short",
      day: "numeric",
      timeZone: "Asia/Tehran",
    });
  } catch {
    return iso.slice(5, 10);
  }
}

export function formatDateFa(locale: string, iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(localeTag(locale), {
      year: "numeric",
      month: "short",
      day: "numeric",
      timeZone: "Asia/Tehran",
    });
  } catch {
    return iso;
  }
}
