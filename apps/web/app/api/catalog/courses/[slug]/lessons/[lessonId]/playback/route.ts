import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { apiBaseUrl, SESSION_COOKIE_NAME } from "../../../../../../../../lib/auth-constants";

type Ctx = {
  params: Promise<{ slug: string; lessonId: string }>;
};

export async function GET(_request: Request, ctx: Ctx) {
  const { slug, lessonId } = await ctx.params;
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return NextResponse.json({ message: "ورود لازم است." }, { status: 401 });
  }
  const res = await fetch(
    `${apiBaseUrl()}/catalog/courses/${encodeURIComponent(slug)}/lessons/${encodeURIComponent(lessonId)}/playback`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        "x-session-token": token,
      },
      cache: "no-store",
    },
  );
  const data = await res.json().catch(() => ({ message: "خطا" }));
  return NextResponse.json(data, {
    status: res.status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
