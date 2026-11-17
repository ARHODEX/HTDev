import { LocalObjectStorage } from "./local-object-storage";
import type {
  ObjectStorageAdapter,
  VideoStorageBackendId,
} from "./object-storage.types";

/**
 * Selects the storage adapter. MinIO is reserved for a future phase —
 * requesting it today throws so we never half-wire object storage.
 */
export function resolveVideoStorageBackendId(): VideoStorageBackendId {
  const raw = (process.env.VIDEO_STORAGE_BACKEND || "local").trim().toLowerCase();
  if (raw === "local") return "local";
  if (raw === "minio") return "minio";
  throw new Error(`UNSUPPORTED_VIDEO_STORAGE_BACKEND:${raw}`);
}

export function createObjectStorageAdapter(
  local: LocalObjectStorage,
): ObjectStorageAdapter {
  const id = resolveVideoStorageBackendId();
  if (id === "local") return local;
  // Intentionally not implemented in Phase 2 — keep MinIO out of runtime.
  throw new Error(
    "VIDEO_STORAGE_BACKEND=minio is not enabled yet; keep VIDEO_STORAGE_BACKEND=local",
  );
}
