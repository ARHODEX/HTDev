import { Injectable, Logger } from "@nestjs/common";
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
import {
  assertSafeObjectKey,
  type ObjectStat,
  type ObjectStorageAdapter,
  type PutObjectInput,
  type VideoStorageBackendId,
  type VideoStorageRootKind,
} from "./object-storage.types";

/**
 * Local filesystem adapter. Roots are private directories — never under
 * Next.js public/ or nginx static lesson trees for DX_VOD masters/packages/keys.
 *
 * Env:
 * - VIDEO_MASTER_ROOT
 * - VIDEO_PACKAGE_ROOT
 * - VIDEO_KEY_ROOT
 *
 * Symlink escape: resolved real paths must remain under the real root.
 */
@Injectable()
export class LocalObjectStorage implements ObjectStorageAdapter {
  readonly backendId: VideoStorageBackendId = "local";
  private readonly logger = new Logger(LocalObjectStorage.name);

  private rootPath(kind: VideoStorageRootKind): string {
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
      process.env.VIDEO_KEY_ROOT?.trim() ||
      path.join(cwd, ".data", "vod", "keys")
    );
  }

  private async resolveSafe(
    kind: VideoStorageRootKind,
    objectKey: string,
  ): Promise<string> {
    assertSafeObjectKey(objectKey);
    const configuredRoot = path.resolve(this.rootPath(kind));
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
        if (err instanceof Error && err.message === "INVALID_OBJECT_KEY") {
          throw err;
        }
      }
      const parent = path.dirname(cursor);
      if (parent === cursor) break;
      cursor = parent;
    }

    return full;
  }

  async put(kind: VideoStorageRootKind, input: PutObjectInput): Promise<void> {
    const full = await this.resolveSafe(kind, input.objectKey);
    await mkdir(path.dirname(full), { recursive: true });
    const verified = await this.resolveSafe(kind, input.objectKey);
    await writeFile(verified, input.body, { flag: "wx" });
    this.logger.debug(
      `put ${kind}/${input.objectKey} (${input.body.length} B)`,
    );
  }

  async putFile(
    kind: VideoStorageRootKind,
    objectKey: string,
    absoluteSourcePath: string,
    _contentType?: string,
  ): Promise<void> {
    const src = path.resolve(absoluteSourcePath);
    const st = await stat(src);
    if (!st.isFile()) throw new Error("INVALID_SOURCE_FILE");
    const full = await this.resolveSafe(kind, objectKey);
    await mkdir(path.dirname(full), { recursive: true });
    const verified = await this.resolveSafe(kind, objectKey);
    // Stream copy with exclusive create — avoids loading the whole file into JS memory.
    await pipeline(
      createReadStream(src),
      createWriteStream(verified, { flags: "wx" }),
    );
    this.logger.debug(`putFile ${kind}/${objectKey} (${st.size} B)`);
  }

  async get(kind: VideoStorageRootKind, objectKey: string): Promise<Buffer> {
    const full = await this.resolveSafe(kind, objectKey);
    return readFile(full);
  }

  async materializeToFile(
    kind: VideoStorageRootKind,
    objectKey: string,
    absoluteDestPath: string,
  ): Promise<void> {
    const full = await this.resolveSafe(kind, objectKey);
    const dest = path.resolve(absoluteDestPath);
    await mkdir(path.dirname(dest), { recursive: true });
    await copyFile(full, dest);
  }

  async exists(kind: VideoStorageRootKind, objectKey: string): Promise<boolean> {
    try {
      await stat(await this.resolveSafe(kind, objectKey));
      return true;
    } catch {
      return false;
    }
  }

  async stat(
    kind: VideoStorageRootKind,
    objectKey: string,
  ): Promise<ObjectStat | null> {
    try {
      const s = await stat(await this.resolveSafe(kind, objectKey));
      if (!s.isFile()) return null;
      return { objectKey, byteSize: s.size };
    } catch {
      return null;
    }
  }

  async delete(kind: VideoStorageRootKind, objectKey: string): Promise<void> {
    try {
      await unlink(await this.resolveSafe(kind, objectKey));
    } catch {
      // idempotent
    }
  }
}
