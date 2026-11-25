import { createHash } from "node:crypto";
import {
  createReadStream,
} from "node:fs";

import {
  open,
  lstat,
} from "node:fs/promises";

import {
  BadRequestException,
} from "@nestjs/common";

import {
  VIDEO_MASTER_MAX_BYTES,
} from "./video-upload.rules";

export async function inspectVideoUploadFile(
  filename: string,
): Promise<{
  header: Buffer;
  byteSize: number;
  checksumSha256: string;
}> {
  const stat = await lstat(filename);

  if (
    !stat.isFile() ||
    stat.isSymbolicLink() ||
    stat.size <= 0 ||
    stat.size > VIDEO_MASTER_MAX_BYTES
  ) {
    throw new BadRequestException(
      "فایل آپلود نامعتبر است.",
    );
  }

  const handle = await open(filename, "r");

  let header: Buffer;

  try {
    const buffer = Buffer.alloc(
      Math.min(stat.size, 64),
    );

    const result = await handle.read(
      buffer,
      0,
      buffer.length,
      0,
    );

    header = buffer.subarray(
      0,
      result.bytesRead,
    );
  } finally {
    await handle.close();
  }

  const hash = createHash("sha256");

  let byteSize = 0;

  for await (
    const chunk of createReadStream(filename, {
      highWaterMark: 64 * 1024,
    })
  ) {
    const bytes = Buffer.isBuffer(chunk)
      ? chunk
      : Buffer.from(chunk);

    byteSize += bytes.length;

    if (byteSize > VIDEO_MASTER_MAX_BYTES) {
      throw new BadRequestException(
        "حجم فایل بیش از حد مجاز است.",
      );
    }

    hash.update(bytes);
  }

  if (byteSize !== stat.size) {
    throw new BadRequestException(
      "حجم فایل هنگام پردازش تغییر کرده است.",
    );
  }

  return {
    header,
    byteSize,
    checksumSha256: hash.digest("hex"),
  };
}
