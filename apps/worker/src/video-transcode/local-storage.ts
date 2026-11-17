/**
 * Worker-local ObjectStorageAdapter (mirrors apps/api LocalObjectStorage contract).
 * MinIO remains fail-closed via VIDEO_STORAGE_BACKEND.
 */
import { createReadStream, createWriteStream } from "node:fs";
import {
  copyFile,
  lstat,
  mkdir,
  readFile,
  realpath,
  stat,
  unlink,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream/promises";

export type VideoStorageRootKind = "master" | "package" | "key";

export type ObjectStorageAdapter = {
  readonly backendId: "local" | "minio";
  put(
    root: VideoStorageRootKind,
    input: { objectKey: string; body: Buffer; contentType?: string },
  ): Promise<void>;
  putFile(
    root: VideoStorageRootKind,
    objectKey: string,
    absoluteSourcePath: string,
    contentType?: string,
  ): Promise<void>;
  get(root: VideoStorageRootKind, objectKey: string): Promise<Buffer>;
  materializeToFile(
    root: VideoStorageRootKind,
    objectKey: string,
    absoluteDestPath: string,
  ): Promise<void>;
  exists(root: VideoStorageRootKind, objectKey: string): Promise<boolean>;
  delete(root: VideoStorageRootKind, objectKey: string): Promise<void>;
};

function assertSafeObjectKey(objectKey: string): void {
  if (
    !objectKey ||
    objectKey.includes("..") ||
    objectKey.startsWith("/") ||
    objectKey.includes("\\") ||
    objectKey.includes("\0")
  ) {
    throw new Error("INVALID_OBJECT_KEY");
  }
}

function rootPath(kind: VideoStorageRootKind): string {
  const cwd = process.cwd();
  if (kind === "master") {
    return (
      process.env.VIDEO_MASTER_ROOT?.trim() ||
      path.join(cwd, ".data", "vod", "masters")
    );
  }
  if (kind === "package") {
    return (
      process.env.VIDEO_PACKAGE_ROOT?.trim() ||
      path.join(cwd, ".data", "vod", "packages")
    );
  }
  return (
    process.env.VIDEO_KEY_ROOT?.trim() || path.join(cwd, ".data", "vod", "keys")
  );
}

async function resolveSafe(
  kind: VideoStorageRootKind,
  objectKey: string,
): Promise<string> {
  assertSafeObjectKey(objectKey);
  const configuredRoot = path.resolve(rootPath(kind));
  await mkdir(configuredRoot, { recursive: true });
  const rootReal = await realpath(configuredRoot);
  const full = path.resolve(rootReal, objectKey);
  if (!full.startsWith(rootReal + path.sep) && full !== rootReal) {
    throw new Error("INVALID_OBJECT_KEY");
  }
  let cursor = full;
  while (cursor.startsWith(rootReal + path.sep)) {
    try {
      const st = await lstat(cursor);
      if (st.isSymbolicLink()) {
        const target = await realpath(cursor).catch(() => null);
        if (
          !target ||
          (!target.startsWith(rootReal + path.sep) && target !== rootReal)
        ) {
          throw new Error("INVALID_OBJECT_KEY");
        }
      }
    } catch (err) {
      if (err instanceof Error && err.message === "INVALID_OBJECT_KEY") throw err;
    }
    const parent = path.dirname(cursor);
    if (parent === cursor) break;
    cursor = parent;
  }
  return full;
}

export function createWorkerObjectStorage(): ObjectStorageAdapter {
  const backend = (process.env.VIDEO_STORAGE_BACKEND || "local")
    .trim()
    .toLowerCase();
  if (backend === "minio") {
    throw new Error(
      "VIDEO_STORAGE_BACKEND=minio is not enabled yet; keep VIDEO_STORAGE_BACKEND=local",
    );
  }
  if (backend !== "local") {
    throw new Error(`UNSUPPORTED_VIDEO_STORAGE_BACKEND:${backend}`);
  }

  return {
    backendId: "local",
    async put(kind, input) {
      const full = await resolveSafe(kind, input.objectKey);
      await mkdir(path.dirname(full), { recursive: true });
      await writeFile(await resolveSafe(kind, input.objectKey), input.body, {
        flag: "wx",
      });
    },
    async putFile(kind, objectKey, absoluteSourcePath) {
      const src = path.resolve(absoluteSourcePath);
      const st = await stat(src);
      if (!st.isFile()) throw new Error("INVALID_SOURCE_FILE");
      await mkdir(path.dirname(await resolveSafe(kind, objectKey)), {
        recursive: true,
      });
      const verified = await resolveSafe(kind, objectKey);
      await pipeline(
        createReadStream(src),
        createWriteStream(verified, { flags: "wx" }),
      );
    },
    async get(kind, objectKey) {
      return readFile(await resolveSafe(kind, objectKey));
    },
    async materializeToFile(kind, objectKey, absoluteDestPath) {
      const full = await resolveSafe(kind, objectKey);
      const dest = path.resolve(absoluteDestPath);
      await mkdir(path.dirname(dest), { recursive: true });
      await copyFile(full, dest);
    },
    async exists(kind, objectKey) {
      try {
        await stat(await resolveSafe(kind, objectKey));
        return true;
      } catch {
        return false;
      }
    },
    async delete(kind, objectKey) {
      try {
        await unlink(await resolveSafe(kind, objectKey));
      } catch {
        /* idempotent */
      }
    },
  };
}

export function buildPackageObjectKey(input: {
  courseId: string;
  assetId: string;
  version: number;
  relativePath: string;
}): string {
  const courseId = input.courseId.replace(/[^a-zA-Z0-9_-]/g, "");
  const assetId = input.assetId.replace(/[^a-zA-Z0-9_-]/g, "");
  const rel = input.relativePath.replace(/\\/g, "/").replace(/^\/+/, "");
  if (
    !courseId ||
    !assetId ||
    !rel ||
    rel.includes("..") ||
    path.isAbsolute(rel)
  ) {
    throw new Error("INVALID_PACKAGE_KEY");
  }
  return `courses/${courseId}/assets/${assetId}/v${input.version}/hls/${rel}`;
}
