import { Notice } from "@zharfa/ui";

/** Honest disclosure when a list endpoint applies a hard take-cap. */
export function AdminListCapNotice({
  loaded,
  cap,
  noun = "مورد",
}: {
  loaded: number;
  cap: number;
  noun?: string;
}) {
  if (loaded < cap) return null;
  return (
    <Notice tone="warning" title="فهرست محدود شده">
      حداکثر {cap.toLocaleString("fa-IR")} {noun} از API بارگذاری شده است. اگر
      تعداد واقعی بیشتر باشد، این صفحه همهٔ ردیف‌ها را نشان نمی‌دهد و نباید
      به‌عنوان فهرست کامل در نظر گرفته شود.
    </Notice>
  );
}
