import { createHash, randomUUID } from "node:crypto";
import { BadRequestException } from "@nestjs/common";

/** Max master upload size (150 MiB) — same ceiling as legacy OWNER progressive. */
export const VIDEO_MASTER_MAX_BYTES = 150 * 1024 * 1024;

export type VideoMasterKind = {
  contentType: string;
  ext: string;
  check: (bytes: Buffer) => boolean;
};

const MASTER_KINDS: Record<string, VideoMasterKind> = {
  "video/mp4": {
    contentType: "video/mp4",
    ext: "mp4",
    check: (bytes) =>
      bytes.length >= 16 &&
      bytes.readUInt32BE(0) >= 16 &&
      bytes.subarray(4, 8).equals(Buffer.from("ftyp")),
  },
  "video/webm": {
    contentType: "video/webm",
    ext: "webm",
    check: (bytes) =>
      bytes.length >= 4 &&
      bytes[0] === 0x1a &&
      bytes[1] === 0x45 &&
      bytes[2] === 0xdf &&
      bytes[3] === 0xa3,
  },
  "video/ogg": {
    contentType: "video/ogg",
    ext: "ogg",
    check: (bytes) => bytes.subarray(0, 4).toString("ascii") === "OggS",
  },
};

export function resolveVideoMasterKind(input: {
  contentType?: string | null;
  filename?: string | null;
}): VideoMasterKind | null {
  const mime = (input.contentType || "").trim().toLowerCase().split(";")[0]!;
  if (MASTER_KINDS[mime]) return MASTER_KINDS[mime]!;
  const name = (input.filename || "").toLowerCase();
  if (name.endsWith(".mp4")) return MASTER_KINDS["video/mp4"]!;
  if (name.endsWith(".webm")) return MASTER_KINDS["video/webm"]!;
  if (name.endsWith(".ogg") || name.endsWith(".ogv")) return MASTER_KINDS["video/ogg"]!;
  return null;
}

export function assertVideoMasterFileHeader(input: {
  contentType?: string | null;
  filename?: string | null;
  header: Buffer;
  byteSize: number;
}): VideoMasterKind {
  const kind = resolveVideoMasterKind(input);

  if (!kind) {
    throw new BadRequestException(
      "نوع فایل ویدیو مجاز نیست.",
    );
  }

  if (
    !Number.isSafeInteger(input.byteSize) ||
    input.byteSize <= 0 ||
    input.byteSize > VIDEO_MASTER_MAX_BYTES ||
    input.header.length > input.byteSize
  ) {
    throw new BadRequestException(
      "حجم ویدیو باید بین یک بایت و ۱۵۰ مگابایت باشد.",
    );
  }

  if (!kind.check(input.header)) {
    throw new BadRequestException(
      "محتوای فایل با نوع ویدیو هم‌خوان نیست.",
    );
  }

  if (
    kind.ext === "mp4" &&
    input.header.readUInt32BE(0) > input.byteSize
  ) {
    throw new BadRequestException(
      "ساختار اولیه فایل MP4 نامعتبر است.",
    );
  }

  return kind;
}

export function assertVideoMasterPayload(input: {
  contentType?: string | null;
  filename?: string | null;
  bytes: Buffer;
}): VideoMasterKind {
  return assertVideoMasterFileHeader({
    contentType: input.contentType,
    filename: input.filename,
    header: input.bytes.subarray(0, 64),
    byteSize: input.bytes.length,
  });
}

/** Display-only original name — never used as a storage path segment. */
export function sanitizeOriginalFilename(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const base = raw
    .replace(/\\/g, "/")
    .split("/")
    .pop()
    ?.normalize("NFKC")
    .split("").filter((character) => character.charCodeAt(0) >= 32 && character.charCodeAt(0) !== 127).join("")
    .replace(/[<>:"|?*]/g, "_")
    .trim();
  if (!base) return null;
  return base.slice(0, 120);
}

/**
 * Opaque master key under VIDEO_MASTER_ROOT.
 * Never includes user-controlled path segments.
 * Processed packages must use VIDEO_PACKAGE_ROOT via a different key family (later phases).
 */
export function buildMasterObjectKey(input: {
  courseId: string;
  assetId: string;
  ext: string;
}): string {
  const courseId = input.courseId.replace(/[^a-zA-Z0-9_-]/g, "");
  const assetId = input.assetId.replace(/[^a-zA-Z0-9_-]/g, "");
  const ext = input.ext.replace(/[^a-z0-9]/gi, "").toLowerCase();
  if (!courseId || !assetId || !ext) {
    throw new BadRequestException("شناسهٔ ذخیرهٔ ویدیو نامعتبر است.");
  }
  return `courses/${courseId}/assets/${assetId}/source.${ext}`;
}

export function sha256Hex(buf: Buffer): string {
  return createHash("sha256").update(buf).digest("hex");
}

export function newUploadIdempotencyToken(): string {
  return randomUUID();
}

/** Reject legacy public media URLs for new instructor lesson media writes. */
export function assertNotPublicMediaPath(value: string | null | undefined): void {
  if (!value) return;
  const v = value.trim();
  if (
    v.includes("/media/lessons/") ||
    v.startsWith("/media/") ||
    /\.(mp4|webm|ogg)(\?|$)/i.test(v)
  ) {
    throw new BadRequestException(
      "آپلود عمومی /media برای مدرس غیرفعال است؛ از آپلود خصوصی DX VOD استفاده کنید.",
    );
  }
}
