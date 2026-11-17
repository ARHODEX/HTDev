import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { cookies } from "next/headers";
import { apiBaseUrl, SESSION_COOKIE_NAME } from "../../../lib/auth-constants";
import { resolveUploadedMediaPath } from "../../../lib/media-storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function streamFile(
  filePath: string,
  range?: { start: number; end: number },
): ReadableStream<Uint8Array> {
  const file = createReadStream(filePath, range);
  return new ReadableStream<Uint8Array>({
    start(controller) {
      file.on("data", (chunk: string | Buffer) => {
        file.pause();
        controller.enqueue(
          new Uint8Array(typeof chunk === "string" ? Buffer.from(chunk) : chunk),
        );
      });
      file.once("end", () => controller.close());
      file.once("error", (error) => controller.error(error));
    },
    pull() {
      file.resume();
    },
    cancel() {
      file.destroy();
    },
  });
}

function isMissingFile(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error.code === "ENOENT" || error.code === "ENOTDIR")
  );
}

function parseRange(value: string, size: number): [number, number] | null {
  const match = /^bytes=(\d*)-(\d*)$/.exec(value);
  if (!match || (!match[1] && !match[2])) return null;

  if (!match[1]) {
    const suffixLength = Number(match[2]);
    if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) return null;
    return [Math.max(0, size - suffixLength), size - 1];
  }

  const start = Number(match[1]);
  const end = match[2] ? Number(match[2]) : size - 1;
  if (
    !Number.isSafeInteger(start) ||
    !Number.isSafeInteger(end) ||
    start < 0 ||
    end < start ||
    start >= size
  ) {
    return null;
  }
  return [start, Math.min(end, size - 1)];
}

function mediaPathFromSegments(asset: string[]): string | null {
  if (asset.length !== 2) return null;
  const [category, filename] = asset;
  if (category !== "covers" && category !== "lessons") return null;
  return `/media/${category}/${filename}`;
}

/**
 * Ask Nest for progressive media authorization.
 * Covers are public; lessons require session + entitlement (or OWNER).
 */
async function authorizeDelivery(
  mediaPath: string,
  category: "covers" | "lessons",
): Promise<Response | null> {
  if (category === "covers") {
    return null; // intentionally public catalog/cover assets
  }

  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return new Response(JSON.stringify({ message: "ورود لازم است." }), {
      status: 401,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "private, no-store",
      },
    });
  }

  const url = new URL(`${apiBaseUrl()}/catalog/media/access`);
  url.searchParams.set("path", mediaPath);
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      "x-session-token": token,
    },
    cache: "no-store",
  });

  if (res.ok) return null;

  const status = res.status === 401 || res.status === 403 || res.status === 404
    ? res.status
    : 403;
  const payload = (await res.json().catch(() => null)) as {
    message?: string;
  } | null;
  return new Response(
    JSON.stringify({
      message: payload?.message?.trim() || "دسترسی به این رسانه را ندارید.",
    }),
    {
      status,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "private, no-store",
      },
    },
  );
}

async function serveMedia(
  request: Request,
  asset: string[],
  method: "GET" | "HEAD",
): Promise<Response> {
  const mediaPath = mediaPathFromSegments(asset);
  if (!mediaPath) return new Response(null, { status: 404 });

  const category = asset[0] as "covers" | "lessons";
  const denied = await authorizeDelivery(mediaPath, category);
  if (denied) return denied;

  const media = resolveUploadedMediaPath(asset);
  if (!media) return new Response(null, { status: 404 });

  let file;
  try {
    file = await stat(media.filePath);
  } catch (error) {
    if (isMissingFile(error)) return new Response(null, { status: 404 });
    throw error;
  }
  if (!file.isFile()) return new Response(null, { status: 404 });

  const isPublicCover = category === "covers";
  const headers = new Headers({
    "Accept-Ranges": "bytes",
    "Cache-Control": isPublicCover
      ? "public, max-age=31536000, immutable"
      : "private, no-store",
    "Content-Type": media.contentType,
    "X-Content-Type-Options": "nosniff",
  });

  const rangeHeader = request.headers.get("range");
  if (!rangeHeader) {
    headers.set("Content-Length", String(file.size));
    if (method === "HEAD") {
      return new Response(null, { status: 200, headers });
    }
    return new Response(streamFile(media.filePath), { headers });
  }

  const range = parseRange(rangeHeader, file.size);
  if (!range) {
    headers.set("Content-Range", `bytes */${file.size}`);
    return new Response(null, { status: 416, headers });
  }

  const [start, end] = range;
  headers.set("Content-Length", String(end - start + 1));
  headers.set("Content-Range", `bytes ${start}-${end}/${file.size}`);
  if (method === "HEAD") {
    return new Response(null, { status: 206, headers });
  }
  return new Response(streamFile(media.filePath, { start, end }), {
    status: 206,
    headers,
  });
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ asset: string[] }> },
) {
  const { asset } = await params;
  return serveMedia(request, asset, "GET");
}

export async function HEAD(
  request: Request,
  { params }: { params: Promise<{ asset: string[] }> },
) {
  const { asset } = await params;
  return serveMedia(request, asset, "HEAD");
}
