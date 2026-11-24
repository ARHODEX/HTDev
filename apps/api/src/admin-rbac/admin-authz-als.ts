import { AsyncLocalStorage } from "node:async_hooks";
import type { AdminAuthzSnapshot } from "./admin-authorization.service";

/**
 * Request-scoped memoization for RBAC snapshots.
 * Cleared when the Nest request ALS context ends — never shared across users/requests.
 * Revocation still applies on the next HTTP request (fresh Map).
 */
export const adminAuthzAls = new AsyncLocalStorage<
  Map<string, Promise<AdminAuthzSnapshot>>
>();
