/** Shared Persian labels for enum-like statuses shown in UI. */

export function userRoleLabel(role: string): string {
  switch (role) {
    case "STUDENT":
      return "دانشجو";
    case "INSTRUCTOR":
      return "مدرس";
    case "OWNER":
      return "مالک";
    default:
      return role;
  }
}

/** TailAdmin Badge color for user roles — distinct + dark-mode safe. */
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

export function publicationStatusLabel(status: string): string {
  switch (status) {
    case "DRAFT":
      return "پیش‌نویس";
    case "PUBLISHED":
      return "منتشرشده";
    case "UNPUBLISHED":
      return "برداشته‌شده";
    case "ARCHIVED":
      return "بایگانی";
    default:
      return status;
  }
}

export function offerKindLabel(kind: string): string {
  switch (kind) {
    case "PAID":
      return "پولی";
    case "FREE":
      return "رایگان";
    case "PRE_SALE":
      return "پیش‌فروش";
    case "COMING_SOON":
      return "به‌زودی";
    default:
      return kind;
  }
}

export function credentialsStatusLabel(status: string): string {
  switch (status) {
    case "PRESENT":
      return "آماده";
    case "MISSING":
      return "ندارد";
    default:
      return status;
  }
}

export function integrationStatusLabel(status: string): string {
  switch (status) {
    case "IMPLEMENTED":
      return "پیاده‌سازی‌شده";
    case "IMPLEMENTED_BUT_CREDENTIALS_REQUIRED":
      return "نیازمند اعتبارنامه";
    case "PARTIAL":
      return "ناقص";
    case "NOT_CONFIGURED":
    case "MISSING":
      return "پیکربندی‌نشده";
    case "DISABLED":
      return "غیرفعال";
    default:
      return status;
  }
}

/** Admin payments table — Persian label + badge tone key for gateway health. */
export function gatewayHealthPresentation(gateway: {
  usableAtCheckout?: boolean;
  integrationStatus?: string | null;
}): { label: string; status: string } {
  if (gateway.usableAtCheckout) {
    return { label: "قابل خرید", status: "PUBLISHED" };
  }
  const code = gateway.integrationStatus ?? "MISSING";
  return { label: integrationStatusLabel(code), status: code };
}

export function configSourceLabel(source: string): string {
  switch (source) {
    case "env":
      return "محیط";
    case "database":
      return "پایگاه‌داده";
    case "missing":
      return "بدون منبع";
    default:
      return source;
  }
}
