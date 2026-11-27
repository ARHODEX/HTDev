/**
 * Backend-agnostic object storage contract for DX VOD masters/packages/keys.
 *
 * Local now; MinIO reserved via VIDEO_STORAGE_BACKEND (fail-closed until wired).
 */

export type VideoStorageBackendId = "local" | "minio";

export type VideoStorageRootKind = "master" | "package" | "key";

export type PutObjectInput = {
  /** Opaque relative key, e.g. masters/{assetId}/source.mp4 — never a public URL. */
  objectKey: string;
  body: Buffer;
  contentType?: string;
};

export type ObjectStat = {
  objectKey: string;
  byteSize: number;
  contentType?: string;
};

export interface ObjectStorageAdapter {
  readonly backendId: VideoStorageBackendId;

  /** Persist bytes under the given root. Fails if key escapes root or already exists (wx). */
  put(
    root: VideoStorageRootKind,
    input: PutObjectInput,
  ): Promise<void>;

  /**
   * Stream a local file into storage (preferred for large masters/packages).
   * Must not load the whole file into a JS Buffer when avoidable.
   */
  putFile(
    root: VideoStorageRootKind,
    objectKey: string,
    absoluteSourcePath: string,
    contentType?: string,
  ): Promise<void>;

  get(root: VideoStorageRootKind, objectKey: string): Promise<Buffer>;

  /**
   * Materialize object to a local absolute path for ffmpeg / tooling.
   * Destination parent dirs are created; path must not escape caller temp root
   * (caller responsibility). Uses streaming copy where possible.
   */
  materializeToFile(
    root: VideoStorageRootKind,
    objectKey: string,
    absoluteDestPath: string,
  ): Promise<void>;

  exists(root: VideoStorageRootKind, objectKey: string): Promise<boolean>;

  stat(root: VideoStorageRootKind, objectKey: string): Promise<ObjectStat | null>;

  /**
   * Delete object if present. Idempotent.
   * Masters should only be deleted via explicit OWNER/ops flows.
   */
  delete(root: VideoStorageRootKind, objectKey: string): Promise<void>;
}

export function assertSafeObjectKey(objectKey: string): void {
  if (
    typeof objectKey !== "string" ||
    !objectKey ||
    objectKey.length > 1024 ||
    objectKey.includes("..") ||
    objectKey.startsWith("/") ||
    objectKey.includes("\\") ||
    // eslint-disable-next-line no-control-regex -- reject ASCII control characters at this boundary
    /[\x00-\x1f\x7f]/.test(objectKey) ||
    objectKey.split("/").some(
      (segment) =>
        !segment ||
        segment === "." ||
        segment.length > 255,
    )
  ) {
    throw new Error("INVALID_OBJECT_KEY");
  }
}
