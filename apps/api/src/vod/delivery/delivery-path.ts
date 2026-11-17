import { BadRequestException } from "@nestjs/common";

/**
 * Relative HLS paths under a version package only.
 * Rejects traversal, absolute paths, and escapes outside the authorized tree.
 */
export function assertSafeHlsRelativePath(raw: string): string {
  const rel = raw.replace(/\\/g, "/").replace(/^\/+/, "").trim();
  if (!rel) throw new BadRequestException("مسیر نامعتبر است.");
  if (rel.includes("..") || rel.includes("\0") || rel.startsWith("/")) {
    throw new BadRequestException("مسیر نامعتبر است.");
  }
  if (!/^[a-zA-Z0-9._/-]+$/.test(rel)) {
    throw new BadRequestException("مسیر نامعتبر است.");
  }
  // Only playlist/segment shapes produced by our packager.
  if (
    rel !== "master.m3u8" &&
    !/^stream_\d+\/index\.m3u8$/.test(rel) &&
    !/^stream_\d+\/seg_\d+\.ts$/.test(rel)
  ) {
    throw new BadRequestException("مسیر رسانه مجاز نیست.");
  }
  return rel;
}

export function buildPackageObjectKey(input: {
  courseId: string;
  assetId: string;
  version: number;
  relativePath: string;
}): string {
  const courseId = input.courseId.replace(/[^a-zA-Z0-9_-]/g, "");
  const assetId = input.assetId.replace(/[^a-zA-Z0-9_-]/g, "");
  const rel = assertSafeHlsRelativePath(input.relativePath);
  if (!courseId || !assetId || !Number.isInteger(input.version) || input.version < 1) {
    throw new BadRequestException("شناسهٔ بسته نامعتبر است.");
  }
  return `courses/${courseId}/assets/${assetId}/v${input.version}/hls/${rel}`;
}

export function contentTypeForHlsPath(rel: string): string {
  if (rel.endsWith(".m3u8")) return "application/vnd.apple.mpegurl";
  if (rel.endsWith(".ts")) return "video/mp2t";
  return "application/octet-stream";
}
