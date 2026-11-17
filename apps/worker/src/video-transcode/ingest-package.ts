import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import {
  buildPackageObjectKey,
  type ObjectStorageAdapter,
} from "./local-storage.js";

export type IngestedObject = {
  objectKey: string;
  relativePath: string;
  byteSize: number;
  contentType: string;
};

function contentTypeFor(rel: string): string {
  if (rel.endsWith(".m3u8")) return "application/vnd.apple.mpegurl";
  if (rel.endsWith(".ts")) return "video/mp2t";
  if (rel.endsWith(".jpg") || rel.endsWith(".jpeg")) return "image/jpeg";
  return "application/octet-stream";
}

async function walkFiles(dir: string, base = dir): Promise<string[]> {
  const out: string[] = [];
  const entries = await readdir(dir, { withFileTypes: true });
  for (const ent of entries) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      out.push(...(await walkFiles(full, base)));
    } else if (ent.isFile()) {
      out.push(path.relative(base, full));
    }
  }
  return out;
}

/**
 * Upload every file under local HLS output dir into the private package root.
 * Never writes under public/ or /media.
 */
export async function ingestHlsPackage(input: {
  storage: ObjectStorageAdapter;
  courseId: string;
  assetId: string;
  version: number;
  localDir: string;
}): Promise<IngestedObject[]> {
  const rels = await walkFiles(input.localDir);
  const ingested: IngestedObject[] = [];
  for (const rel of rels) {
    const normalized = rel.split(path.sep).join("/");
    const objectKey = buildPackageObjectKey({
      courseId: input.courseId,
      assetId: input.assetId,
      version: input.version,
      relativePath: normalized,
    });
    const abs = path.join(input.localDir, rel);
    const st = await stat(abs);
    await input.storage.putFile(
      "package",
      objectKey,
      abs,
      contentTypeFor(normalized),
    );
    ingested.push({
      objectKey,
      relativePath: normalized,
      byteSize: st.size,
      contentType: contentTypeFor(normalized),
    });
  }
  return ingested;
}
