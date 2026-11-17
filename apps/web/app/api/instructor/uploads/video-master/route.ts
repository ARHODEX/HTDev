import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { apiBaseUrl, SESSION_COOKIE_NAME } from "../../../../../lib/auth-constants";
import { assertSameOrigin } from "../../../../../lib/csrf";

export const runtime = "nodejs";

/**
 * BFF for private DX VOD master upload.
 * Forwards multipart to Nest — Nest owns CourseInstructor checks and ObjectStorageAdapter put.
 * Never writes to public/ or /media/lessons.
 */
export async function POST(request: Request) {
  const blocked = assertSameOrigin(request);
  if (blocked) return blocked;

  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return NextResponse.json({ message: "یافت نشد." }, { status: 404 });
  }

  const url = new URL(request.url);
  const courseId = url.searchParams.get("courseId")?.trim();
  if (!courseId) {
    return NextResponse.json({ message: "courseId الزامی است." }, { status: 400 });
  }

  const form = await request.formData();
  const outbound = new FormData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ message: "فایل ویدیو انتخاب نشده." }, { status: 400 });
  }
  outbound.append("file", file, file.name);
  const lessonId = form.get("lessonId");
  if (typeof lessonId === "string" && lessonId.trim()) {
    outbound.append("lessonId", lessonId.trim());
  }

  const res = await fetch(
    `${apiBaseUrl()}/instructor/me/courses/${encodeURIComponent(courseId)}/video-assets`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "x-session-token": token,
      },
      body: outbound,
      cache: "no-store",
    },
  );

  const data = await res.json().catch(() => ({ message: "خطای سرور" }));
  if (res.status === 401 || res.status === 403) {
    return NextResponse.json({ message: "یافت نشد." }, { status: 404 });
  }
  return NextResponse.json(data, { status: res.status });
}
