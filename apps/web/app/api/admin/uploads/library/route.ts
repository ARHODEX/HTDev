import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { apiBaseUrl, SESSION_COOKIE_NAME } from "../../../../../lib/auth-constants";
import { listUploadedMedia, type MediaKind } from "../../../../../lib/media-storage";

export const runtime = "nodejs";

async function requireOwner() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  const me = await fetch(`${apiBaseUrl()}/identity/me`, {
    headers: {
      Authorization: `Bearer ${token}`,
      "x-session-token": token,
    },
    cache: "no-store",
  });
  if (!me.ok) return null;
  const profile = (await me.json()) as { user?: { role?: string } };
  if (profile.user?.role !== "OWNER") return null;
  return token;
}

export async function GET(request: Request) {
  const owner = await requireOwner();
  if (!owner) {
    return NextResponse.json({ message: "یافت نشد." }, { status: 404 });
  }

  const url = new URL(request.url);
  const raw = url.searchParams.get("kind") ?? "all";
  const kind =
    raw === "image" || raw === "video" || raw === "all"
      ? (raw as MediaKind | "all")
      : "all";

  const items = await listUploadedMedia({ kind });
  return NextResponse.json({ items });
}
