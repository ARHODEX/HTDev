import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { assertAdminBffAccess } from "@/lib/admin-bff-auth";
import { assertSameOrigin } from "@/lib/csrf";
import { saveUploadedMedia } from "@/lib/media-storage";

export const runtime = "nodejs";

const MAX_BYTES = 8 * 1024 * 1024;

const TYPES: Record<string, { ext: string; check: (bytes: Buffer) => boolean }> = {
  "image/jpeg": {
    ext: ".jpg",
    check: (bytes) =>
      bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
  },
  "image/png": {
    ext: ".png",
    check: (bytes) =>
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47,
  },
  "image/webp": {
    ext: ".webp",
    check: (bytes) =>
      bytes.length >= 12 &&
      bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
      bytes.subarray(8, 12).toString("ascii") === "WEBP",
  },
  "image/gif": {
    ext: ".gif",
    check: (bytes) => bytes.subarray(0, 4).toString("ascii") === "GIF8",
  },
};

function kindFor(file: File) {
  const typed = TYPES[file.type];
  if (typed) return typed;
  const name = file.name.toLowerCase();
  if (name.endsWith(".jpg") || name.endsWith(".jpeg")) return TYPES["image/jpeg"];
  if (name.endsWith(".png")) return TYPES["image/png"];
  if (name.endsWith(".webp")) return TYPES["image/webp"];
  if (name.endsWith(".gif")) return TYPES["image/gif"];
  return null;
}

export async function POST(request: Request) {
  const blocked = assertSameOrigin(request);
  if (blocked) return blocked;

  const access = await assertAdminBffAccess("uploads.manage");
  if (!access.ok) {
    return NextResponse.json(
      { code: access.status === 403 ? "UPLOAD_FORBIDDEN" : "NOT_FOUND" },
      { status: access.status },
    );
  }

  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ code: "IMAGE_MISSING" }, { status: 400 });
  }
  const kind = kindFor(file);
  if (!kind) {
    return NextResponse.json({ code: "IMAGE_TYPE" }, { status: 400 });
  }
  if (file.size <= 0 || file.size > MAX_BYTES) {
    return NextResponse.json({ code: "IMAGE_SIZE" }, { status: 400 });
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  if (!kind.check(bytes)) {
    return NextResponse.json({ code: "IMAGE_CONTENT" }, { status: 400 });
  }

  const filename = `${randomUUID()}${kind.ext}`;
  await saveUploadedMedia("covers", filename, bytes);
  return NextResponse.json({ url: `/media/covers/${filename}` });
}
