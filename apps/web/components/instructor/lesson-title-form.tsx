"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Button, Notice } from "@zharfa/ui";
import { authFetch } from "../../lib/api-client";

export function LessonTitleForm({ courseId, lesson }: {
  courseId: string; lesson?: { id: string; title: string };
}) {
  const router = useRouter();
  const sending = useRef(false);
  const [title, setTitle] = useState(lesson?.title ?? "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  async function save(event: FormEvent) {
    event.preventDefault();
    if (sending.current || title.trim().length < 2) return;
    sending.current = true;
    setPending(true);
    setError("");
    setMessage("");
    try {
      const endpoint = "/api/instructor/me/lessons";
      await authFetch(lesson ? endpoint + "/" + encodeURIComponent(lesson.id) : endpoint, {
        method: lesson ? "PATCH" : "POST",
        body: JSON.stringify(lesson ? { title: title.trim() } : { courseId, title: title.trim() }),
      });
      setMessage(lesson ? "عنوان جلسه ذخیره شد." : "پیش‌نویس ایجاد شد.");
      if (!lesson) setTitle("");
      router.refresh();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "ذخیرهٔ جلسه ممکن نشد.");
    } finally {
      sending.current = false;
      setPending(false);
    }
  }
  return <form onSubmit={save}>
    <label>عنوان جلسه <input required minLength={2} maxLength={200} disabled={pending} value={title}
      onChange={event => { setTitle(event.target.value); setMessage(""); }} /></label>
    <Button type="submit" loading={pending} disabled={pending || title.trim().length < 2 || title.trim() === lesson?.title}>
      {lesson ? "ذخیرهٔ عنوان" : "ایجاد پیش‌نویس"}
    </Button>
    {error && <Notice role="alert" tone="error" title="ذخیره انجام نشد">{error}</Notice>}
    <p role="status">{message}</p>
  </form>;
}
