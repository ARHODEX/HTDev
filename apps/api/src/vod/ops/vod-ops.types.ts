export const VOD_OPS_CATEGORIES = [
  "playback",
  "progress",
  "session",
  "delivery",
  "worker",
  "storage",
  "infra",
  "authz",
] as const;

export type VodOpsCategory = (typeof VOD_OPS_CATEGORIES)[number];

export type VodOpsEmitInput = {
  category: VodOpsCategory;
  eventName: string;
  outcome: "SUCCESS" | "FAILURE" | "DENIED" | "ERROR";
  severity?: "INFO" | "WARNING" | "ERROR" | "CRITICAL";
  courseId?: string | null;
  lessonId?: string | null;
  videoAssetId?: string | null;
  sessionId?: string | null;
  correlationId?: string | null;
  source?: string;
  httpStatus?: number | null;
  latencyMs?: number | null;
  errorCategory?: string | null;
  message?: string | null;
  meta?: Record<string, unknown> | null;
  dedupeKey?: string | null;
  /** When true, also bump Redis hourly counter (high-volume safe). */
  bumpCounter?: boolean;
};

export type ComponentHealthStatus =
  | "healthy"
  | "degraded"
  | "unavailable"
  | "unknown";

export type ComponentHealth = {
  id: string;
  label: string;
  status: ComponentHealthStatus;
  detail: string;
  checkedAt: string;
  latencyMs?: number | null;
};
