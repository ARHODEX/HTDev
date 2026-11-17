export type AdminSignalStatus =
  | "ok"
  | "attention"
  | "critical"
  | "unknown"
  | "unavailable";

export type AdminSignalItem = {
  id: string;
  label: string;
  status: AdminSignalStatus;
  count?: number;
  href?: string;
  detail?: string;
};

export type AdminBreadcrumbItem = {
  href?: string;
  label: string;
};
