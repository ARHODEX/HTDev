import { enumLabel } from "@/i18n/enums";

export function orderStatusLabel(locale: string, status: string): string {
  return enumLabel(locale, "orderStatus", status);
}

export function providerLabel(locale: string, provider: string | null): string {
  if (!provider) return "—";
  return enumLabel(locale, "provider", provider);
}

export function licenseStatusLabel(locale: string, status: string): string {
  return enumLabel(locale, "commerceLicense", status);
}
