import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { apiBaseUrl, SESSION_COOKIE_NAME } from "../../../../../lib/auth-constants";
import { mediaUploadDirectory } from "../../../../../lib/media-storage";
import { resolveLocalMediaAssetPath } from "../../../../../lib/media-path";
import { fetchCurrentUser } from "../../../../../lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

type ZipEntry = {
  name: string;
  source: AsyncIterable<Uint8Array>;
};

type ManifestItem = {
  lessonId: string;
  title: string;
  relativeKey: string;
};

/**
 * FREE course bulk ZIP — session + Nest entitlement manifest.
 * Does not read video paths from the public catalog JSON.
 */
export async function GET(
  request: Request,
  ctx: { params: Promise<{ slug: string }> },
) {
  const { slug } = await ctx.params;
  if (!/^[a-z0-9-]{2,80}$/.test(slug)) {
    return NextResponse.json({ message: "دوره یافت نشد." }, { status: 404 });
  }

  const user = await fetchCurrentUser();
  if (!user) {
    const login = new URL("/login", request.url);
    login.searchParams.set("next", `/courses/${slug}`);
    return NextResponse.redirect(login);
  }

  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return NextResponse.json({ message: "ورود لازم است." }, { status: 401 });
  }

  await fetch(`${apiBaseUrl()}/spotplayer/access/free`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "x-session-token": token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ courseSlug: slug }),
    cache: "no-store",
  }).catch(() => null);

  const manifestRes = await fetch(
    `${apiBaseUrl()}/catalog/courses/${encodeURIComponent(slug)}/free-zip-manifest`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        "x-session-token": token,
      },
      cache: "no-store",
    },
  );
  if (!manifestRes.ok) {
    const status = manifestRes.status === 403 ? 403 : 404;
    return NextResponse.json(
      { message: "دانلود یکجا در دسترس نیست." },
      { status },
    );
  }
  const manifest = (await manifestRes.json()) as { items?: ManifestItem[] };
  const entries = await collectEntries(manifest.items ?? []);
  if (entries.length === 0) {
    return NextResponse.json(
      { message: "ویدیویی محلی قابل بسته‌بندی برای این دوره ثبت نشده است." },
      { status: 404 },
    );
  }

  return new NextResponse(zipStream(entries), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${slug}.zip"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

async function collectEntries(items: ManifestItem[]): Promise<ZipEntry[]> {
  const entries: ZipEntry[] = [];
  const used = new Set<string>();
  const root = mediaUploadDirectory();
  let index = 0;
  for (const item of items) {
    const asset = `/media/${item.relativeKey}`;
    const filePath = resolveLocalMediaAssetPath(asset, root);
    if (!filePath) continue;
    const info = await stat(filePath).catch(() => null);
    if (!info?.isFile() || info.size <= 0) continue;
    index += 1;
    const base = `${String(index).padStart(2, "0")} ${safeName(item.title)}`;
    let name = `${base}${path.extname(filePath).toLowerCase()}`;
    let n = 2;
    while (used.has(name)) {
      name = `${base}-${n}${path.extname(filePath).toLowerCase()}`;
      n += 1;
    }
    used.add(name);
    entries.push({ name, source: fileChunks(filePath) });
  }
  return entries;
}

async function* fileChunks(filePath: string): AsyncGenerator<Uint8Array> {
  const stream = createReadStream(filePath, { highWaterMark: 64 * 1024 });
  for await (const chunk of stream) {
    yield chunk as Uint8Array;
  }
}

function safeName(title: string): string {
  const cleaned = title
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return (cleaned || "lesson").slice(0, 80);
}

function zipStream(entries: ZipEntry[]): ReadableStream<Uint8Array> {
  const node = Readable.from(zipRecords(entries));
  return Readable.toWeb(node) as ReadableStream<Uint8Array>;
}

async function* zipRecords(entries: ZipEntry[]): AsyncGenerator<Uint8Array> {
  const now = new Date();
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, "utf8");
    const local = localHeader(nameBuf, now);
    yield local;
    let crc = 0xffffffff;
    let size = 0;
    for await (const chunk of entry.source) {
      crc = crc32Update(crc, chunk);
      size += chunk.byteLength;
      yield chunk;
    }
    crc = (crc ^ 0xffffffff) >>> 0;
    const descriptor = dataDescriptor(crc, size);
    yield descriptor;
    central.push(centralHeader(nameBuf, crc, size, offset, now));
    offset += local.byteLength + size + descriptor.byteLength;
  }
  let centralSize = 0;
  for (const header of central) {
    centralSize += header.byteLength;
    yield header;
  }
  yield endRecord(entries.length, centralSize, offset);
}

function crc32Update(state: number, chunk: Uint8Array): number {
  let c = state;
  for (let i = 0; i < chunk.length; i += 1) {
    c = CRC_TABLE[(c ^ chunk[i]!) & 0xff]! ^ (c >>> 8);
  }
  return c >>> 0;
}

function dosStamp(date: Date): { time: number; day: number } {
  const time =
    (date.getHours() << 11) |
    (date.getMinutes() << 5) |
    Math.floor(date.getSeconds() / 2);
  const day =
    ((date.getFullYear() - 1980) << 9) |
    ((date.getMonth() + 1) << 5) |
    date.getDate();
  return { time, day };
}

function localHeader(name: Buffer, date: Date): Uint8Array {
  const { time, day } = dosStamp(date);
  const header = Buffer.alloc(30 + name.length);
  header.writeUInt32LE(0x04034b50, 0);
  header.writeUInt16LE(20, 4);
  header.writeUInt16LE(0x0808, 6);
  header.writeUInt16LE(0, 8);
  header.writeUInt16LE(time, 10);
  header.writeUInt16LE(day, 12);
  header.writeUInt16LE(name.length, 26);
  name.copy(header, 30);
  return header;
}

function dataDescriptor(crc: number, size: number): Uint8Array {
  const header = Buffer.alloc(16);
  header.writeUInt32LE(0x08074b50, 0);
  header.writeUInt32LE(crc >>> 0, 4);
  header.writeUInt32LE(size, 8);
  header.writeUInt32LE(size, 12);
  return header;
}

function centralHeader(
  name: Buffer,
  crc: number,
  size: number,
  offset: number,
  date: Date,
): Uint8Array {
  const { time, day } = dosStamp(date);
  const header = Buffer.alloc(46 + name.length);
  header.writeUInt32LE(0x02014b50, 0);
  header.writeUInt16LE(20, 4);
  header.writeUInt16LE(20, 6);
  header.writeUInt16LE(0x0808, 8);
  header.writeUInt16LE(0, 10);
  header.writeUInt16LE(time, 12);
  header.writeUInt16LE(day, 14);
  header.writeUInt32LE(crc >>> 0, 16);
  header.writeUInt32LE(size, 20);
  header.writeUInt32LE(size, 24);
  header.writeUInt16LE(name.length, 28);
  header.writeUInt32LE(offset, 42);
  name.copy(header, 46);
  return header;
}

function endRecord(
  count: number,
  centralSize: number,
  offset: number,
): Uint8Array {
  const header = Buffer.alloc(22);
  header.writeUInt32LE(0x06054b50, 0);
  header.writeUInt16LE(count, 8);
  header.writeUInt16LE(count, 10);
  header.writeUInt32LE(centralSize, 12);
  header.writeUInt32LE(offset, 16);
  return header;
}
