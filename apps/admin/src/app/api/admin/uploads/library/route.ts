import { NextResponse } from "next/server";
import { assertAdminBffAccess } from "@/lib/admin-bff-auth";
import { listUploadedMedia } from "@/lib/media-storage";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const access = await assertAdminBffAccess("articles.read");
  if (!access.ok) {
    return NextResponse.json(
      { code: access.status === 403 ? "FORBIDDEN" : "NOT_FOUND" },
      { status: access.status },
    );
  }

  const kind = new URL(request.url).searchParams.get("kind");
  const items = await listUploadedMedia({
    kind: kind === "image" || kind === "video" ? kind : "all",
  });
  return NextResponse.json({ items });
}
