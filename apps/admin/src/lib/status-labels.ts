import { enumLabel } from "@/i18n/enums";

/** Shared labels for enum-like statuses shown in the admin UI. */

export function userRoleLabel(locale: string, role: string): string {
  return enumLabel(locale, "userRole", role);
}

/** TailAdmin Badge color for user roles — distinct and dark-mode safe. */
export function userRoleBadgeColor(
  role: string,
): "info" | "success" | "primary" | "gray" {
  switch (role) {
    case "STUDENT":
      return "info";
    case "INSTRUCTOR":
      return "success";
    case "OWNER":
      return "primary";
    default:
      return "gray";
  }
}

export function publicationStatusLabel(locale: string, status: string): string {
  return enumLabel(locale, "publicationStatus", status);
}

export function offerKindLabel(locale: string, kind: string): string {
  return enumLabel(locale, "offerKind", kind);
}

export function credentialsStatusLabel(locale: string, status: string): string {
  return enumLabel(locale, "credentialsStatus", status);
}

export function integrationStatusLabel(locale: string, status: string): string {
  return enumLabel(locale, "integrationStatus", status);
}

/** Admin payments table — label and badge tone for gateway health. */
export function gatewayHealthPresentation(
  locale: string,
  gateway: {
    usableAtCheckout?: boolean;
    integrationStatus?: string | null;
  },
): { label: string; status: string } {
  if (gateway.usableAtCheckout) {
    return { label: enumLabel(locale, "gatewayHealth", "usable"), status: "PUBLISHED" };
  }
  const code = gateway.integrationStatus ?? "MISSING";
  return { label: integrationStatusLabel(locale, code), status: code };
}

export function configSourceLabel(locale: string, source: string): string {
  return enumLabel(locale, "configSource", source);
}
