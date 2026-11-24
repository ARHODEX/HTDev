import { NextResponse } from "next/server";
import { assertAdminBffAccess } from "../../../../../lib/admin-bff-auth";
import { assertSameOrigin } from "../../../../../lib/csrf";
import { purgeAll } from "../../../../../lib/site-cache";

export async function POST(request: Request) {
  const blocked = assertSameOrigin(request);
  if (blocked) return blocked;

  const access = await assertAdminBffAccess("cache.purge");
  if (!access.ok) {
    return NextResponse.json(
      { message: access.status === 403 ? "مجوز کافی نیست." : "یافت نشد." },
      { status: access.status },
    );
  }

  purgeAll();
  return NextResponse.json(
    { ok: true, purgedAt: new Date().toISOString() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
