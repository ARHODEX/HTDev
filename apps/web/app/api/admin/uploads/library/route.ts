import { NextResponse } from "next/server";
import { assertAdminBffAccess } from "../../../../../lib/admin-bff-auth";
import { listUploadedMedia, type MediaKind } from "../../../../../lib/media-storage";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const access = await assertAdminBffAccess("uploads.manage");
  if (!access.ok) {
    return NextResponse.json(
      { message: access.status === 403 ? "مجوز کافی نیست." : "یافت نشد." },
      { status: access.status },
    );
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
