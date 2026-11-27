import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import type { PrismaClient } from "@prisma/client";

const context = new AsyncLocalStorage<string>();
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function correlationId(value?: string): string { return value && uuid.test(value) ? value : randomUUID(); }
export function currentCorrelationId(): string { return context.getStore() ?? randomUUID(); }
export function withCorrelation<T>(id: string, action: () => T): T { return context.run(correlationId(id), action); }
const telemetry = { persistenceFailures: 0, lastFailureAt: null as string | null, lastPersistedAt: null as string | null, retentionFailures: 0 };
let lastRetention = 0;
export function operationalTelemetry() { return { ...telemetry, scope: "this_process", retentionDays: 30, crossServiceCoverage: "partial" }; }

export async function recordOperationalIncident(db: PrismaClient, input: { requestId?: string; service: "api" | "web" | "worker"; operation: string; code: string; status?: number; resourceId?: string }) {
  const requestId = correlationId(input.requestId ?? currentCorrelationId());
  const diagnostic = { requestId, service: input.service, operation: input.operation.replace(/[^a-zA-Z0-9_./: -]/g, "").slice(0,120), code: /^[A-Z0-9_]{1,80}$/.test(input.code) ? input.code : "APPLICATION_ERROR", status: input.status ?? null, resourceId: /^[a-zA-Z0-9_-]{1,80}$/.test(input.resourceId ?? "") ? input.resourceId : null, severity: "error", timestamp: new Date().toISOString() };
  console.error(JSON.stringify(diagnostic));
  try {
    await db.activityLog.create({ data: { actorKind: "SYSTEM", action: "application.error", entityType: "Request", entityId: requestId, summary: `${diagnostic.code} (${input.status ?? input.service})`, metadata: diagnostic } });
    telemetry.lastPersistedAt = diagnostic.timestamp;
  } catch {
    telemetry.persistenceFailures++; telemetry.lastFailureAt = diagnostic.timestamp;
    console.error(JSON.stringify({ requestId, service: input.service, code: "TELEMETRY_PERSISTENCE_FAILED", timestamp: diagnostic.timestamp }));
  }
  // Bounded cleanup of operational incidents only; never remove financial/security audit events.
  if (Date.now() - lastRetention > 3_600_000) {
    lastRetention = Date.now();
    try {
      const expired = await db.activityLog.findMany({ where: { action: "application.error", createdAt: { lt: new Date(Date.now()-30*86400_000) } }, select: { id: true }, take: 500, orderBy: { createdAt: "asc" } });
      if (expired.length) await db.activityLog.deleteMany({ where: { id: { in: expired.map(row=>row.id) }, action: "application.error" } });
    } catch { telemetry.retentionFailures++; }
  }
  return requestId;
}
