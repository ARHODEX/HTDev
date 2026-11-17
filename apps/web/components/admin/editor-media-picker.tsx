"use client";

import { useEffect, useMemo, useState } from "react";
import { Dialog, Field, Notice } from "@zharfa/ui";

export type EditorMediaKind = "image" | "video";

type MediaCategory = "covers" | "lessons";

type LibraryItem = {
  url: string;
  category: MediaCategory;
  kind: EditorMediaKind;
  filename: string;
  bytes: number;
  updatedAt: string;
};

type CategoryFilter = "all" | MediaCategory;

const IMAGE_ACCEPT =
  "image/jpeg,image/png,image/webp,image/gif,.jpg,.jpeg,.png,.webp,.gif";
const VIDEO_ACCEPT = "video/mp4,video/webm,video/ogg,.mp4,.webm,.ogg";
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_VIDEO_BYTES = 150 * 1024 * 1024;

const CATEGORY_LABEL: Record<MediaCategory, string> = {
  covers: "جلد و تصاویر",
  lessons: "جلسات و ویدیو",
};

const CATEGORY_FILTERS: { id: CategoryFilter; label: string }[] = [
  { id: "all", label: "همه" },
  { id: "covers", label: "جلد و تصاویر" },
  { id: "lessons", label: "جلسات و ویدیو" },
];

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isMediaCategory(value: string): value is MediaCategory {
  return value === "covers" || value === "lessons";
}

export function EditorMediaPicker({
  open,
  kind,
  onClose,
  onInsert,
}: {
  open: boolean;
  kind: EditorMediaKind;
  onClose: () => void;
  onInsert: (payload: { url: string; alt: string }) => void;
}) {
  const [tab, setTab] = useState<"upload" | "link" | "library">("upload");
  const [url, setUrl] = useState("");
  const [alt, setAlt] = useState(kind === "video" ? "ویدیو" : "تصویر");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [library, setLibrary] = useState<LibraryItem[]>([]);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [libraryQuery, setLibraryQuery] = useState("");

  useEffect(() => {
    if (!open) return;
    setTab("upload");
    setUrl("");
    setAlt(kind === "video" ? "ویدیو" : "تصویر");
    setError(null);
    setBusy(false);
    setCategoryFilter("all");
    setLibraryQuery("");
  }, [open, kind]);

  useEffect(() => {
    if (!open || tab !== "library") return;
    let cancelled = false;
    setLibraryLoading(true);
    setError(null);
    void (async () => {
      try {
        const res = await fetch(`/api/admin/uploads/library?kind=${kind}`, {
          cache: "no-store",
        });
        const data = (await res.json()) as {
          items?: LibraryItem[];
          message?: string;
        };
        if (!res.ok) {
          throw new Error(data.message || "بارگذاری کتابخانه ناموفق بود.");
        }
        if (!cancelled) {
          const items = (data.items ?? []).filter(
            (item): item is LibraryItem =>
              Boolean(item?.url) && isMediaCategory(item.category ?? ""),
          );
          setLibrary(items);
        }
      } catch (err) {
        if (!cancelled) {
          setLibrary([]);
          setError(
            err instanceof Error ? err.message : "بارگذاری کتابخانه ناموفق بود.",
          );
        }
      } finally {
        if (!cancelled) setLibraryLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, tab, kind]);

  const filteredLibrary = useMemo(() => {
    const q = libraryQuery.trim().toLowerCase();
    return library.filter((item) => {
      if (categoryFilter !== "all" && item.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.filename.toLowerCase().includes(q) ||
        item.url.toLowerCase().includes(q) ||
        CATEGORY_LABEL[item.category].includes(libraryQuery.trim())
      );
    });
  }, [library, categoryFilter, libraryQuery]);

  const groupedLibrary = useMemo(() => {
    const order: MediaCategory[] = ["covers", "lessons"];
    return order
      .map((category) => ({
        category,
        items: filteredLibrary.filter((item) => item.category === category),
      }))
      .filter((group) => group.items.length > 0);
  }, [filteredLibrary]);

  const categoryCounts = useMemo(() => {
    const counts: Record<CategoryFilter, number> = {
      all: library.length,
      covers: 0,
      lessons: 0,
    };
    for (const item of library) {
      counts[item.category] += 1;
    }
    return counts;
  }, [library]);

  const previewUrl = url.trim();
  const canInsert = Boolean(previewUrl);

  const title = useMemo(
    () => (kind === "video" ? "درج ویدیو در متن" : "درج تصویر در متن"),
    [kind],
  );

  async function uploadFile(file: File) {
    const max = kind === "video" ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
    if (file.size <= 0 || file.size > max) {
      setError(
        kind === "video"
          ? "حجم ویدیو باید کمتر از ۱۵۰ مگابایت باشد."
          : "حجم تصویر باید کمتر از ۸ مگابایت باشد.",
      );
      return;
    }
    const body = new FormData();
    body.set("file", file);
    setBusy(true);
    setError(null);
    try {
      const endpoint =
        kind === "video"
          ? "/api/admin/uploads/lesson-video"
          : "/api/admin/uploads/image";
      const res = await fetch(endpoint, { method: "POST", body });
      const data = (await res.json()) as { url?: string; message?: string };
      if (!res.ok || !data.url) {
        throw new Error(data.message || "بارگذاری ناموفق بود.");
      }
      setUrl(data.url);
      setTab("link");
    } catch (err) {
      setError(err instanceof Error ? err.message : "بارگذاری ناموفق بود.");
    } finally {
      setBusy(false);
    }
  }

  function insert() {
    if (!canInsert) return;
    onInsert({
      url: previewUrl,
      alt: alt.trim() || (kind === "video" ? "ویدیو" : "تصویر"),
    });
    onClose();
  }

  function selectLibraryItem(item: LibraryItem) {
    setUrl(item.url);
    if (!alt.trim() || alt === "تصویر" || alt === "ویدیو") {
      setAlt(kind === "video" ? "ویدیو" : "تصویر");
    }
  }

  return (
    <Dialog
      open={open}
      className="disinab-dialog editor-media-picker"
      title={title}
      indexLabel={
        <span className="disinab-dialog__badge">
          {kind === "video" ? "ویدیو" : "تصویر"}
        </span>
      }
      cancelLabel="انصراف"
      confirmLabel="درج در متن"
      onCancel={() => {
        if (!busy) onClose();
      }}
      onConfirm={() => {
        if (!busy && canInsert) insert();
      }}
    >
      <div className="editor-media-picker__tabs" role="tablist">
        {(
          [
            ["upload", "آپلود"],
            ["link", "لینک"],
            ["library", "کتابخانه"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={
              tab === id
                ? "editor-media-picker__tab is-active"
                : "editor-media-picker__tab"
            }
            onClick={() => setTab(id)}
            disabled={busy}
          >
            {label}
          </button>
        ))}
      </div>

      {error ? (
        <Notice tone="error" title="خطا">
          {error}
        </Notice>
      ) : null}

      {tab === "upload" ? (
        <label className="editor-media-picker__drop">
          <strong>
            {busy
              ? "در حال بارگذاری…"
              : kind === "video"
                ? "فایل ویدیو را انتخاب یا رها کنید"
                : "فایل تصویر را انتخاب یا رها کنید"}
          </strong>
          <span>
            {kind === "video"
              ? "mp4 / webm / ogg تا ۱۵۰ مگابایت"
              : "jpg / png / webp / gif تا ۸ مگابایت"}
          </span>
          <input
            type="file"
            accept={kind === "video" ? VIDEO_ACCEPT : IMAGE_ACCEPT}
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void uploadFile(file);
            }}
          />
        </label>
      ) : null}

      {tab === "link" ? (
        <div className="editor-media-picker__fields">
          <Field
            id="editor-media-url"
            label={kind === "video" ? "نشانی ویدیو" : "نشانی تصویر"}
            mono
            dir="ltr"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder={
              kind === "video"
                ? "/media/lessons/… یا https://…"
                : "/media/covers/…"
            }
          />
          <Field
            id="editor-media-alt"
            label={kind === "video" ? "عنوان ویدیو" : "متن جایگزین (alt)"}
            value={alt}
            onChange={(e) => setAlt(e.target.value)}
          />
        </div>
      ) : null}

      {tab === "library" ? (
        <div className="editor-media-picker__library">
          <div className="editor-media-picker__library-toolbar">
            <div
              className="editor-media-picker__filters"
              role="toolbar"
              aria-label="فیلتر دستهٔ رسانه"
            >
              {CATEGORY_FILTERS.map((filter) => {
                const count = categoryCounts[filter.id];
                const disabled = filter.id !== "all" && count === 0;
                return (
                  <button
                    key={filter.id}
                    type="button"
                    className={
                      categoryFilter === filter.id
                        ? "editor-media-picker__filter is-active"
                        : "editor-media-picker__filter"
                    }
                    aria-pressed={categoryFilter === filter.id}
                    disabled={disabled || libraryLoading}
                    onClick={() => setCategoryFilter(filter.id)}
                  >
                    {filter.label}
                    <em>{count.toLocaleString("fa-IR")}</em>
                  </button>
                );
              })}
            </div>
            <label className="editor-media-picker__search z-field">
              <span className="visually-hidden">جستجو در کتابخانه</span>
              <input
                className="z-field__control"
                type="search"
                value={libraryQuery}
                onChange={(e) => setLibraryQuery(e.target.value)}
                placeholder="جستجو نام فایل…"
                disabled={libraryLoading || library.length === 0}
              />
            </label>
          </div>

          {libraryLoading ? (
            <p className="admin-page__hint">در حال بارگذاری کتابخانه…</p>
          ) : library.length === 0 ? (
            <Notice tone="information" title="خالی">
              هنوز فایلی در کتابخانه نیست. از تب آپلود شروع کنید.
            </Notice>
          ) : filteredLibrary.length === 0 ? (
            <Notice tone="information" title="نتیجه‌ای نیست">
              با این فیلتر یا جستجو رسانه‌ای پیدا نشد.
            </Notice>
          ) : (
            <div className="editor-media-picker__groups">
              {groupedLibrary.map((group) => (
                <section
                  key={group.category}
                  className="editor-media-picker__group"
                  aria-labelledby={`media-group-${group.category}`}
                >
                  <header className="editor-media-picker__group-head">
                    <h3 id={`media-group-${group.category}`}>
                      {CATEGORY_LABEL[group.category]}
                    </h3>
                    <span>
                      {group.items.length.toLocaleString("fa-IR")} مورد
                    </span>
                  </header>
                  <ul className="editor-media-picker__grid">
                    {group.items.map((item) => {
                      const selected = url.trim() === item.url;
                      return (
                        <li key={item.url}>
                          <button
                            type="button"
                            className={
                              selected
                                ? "editor-media-picker__tile is-selected"
                                : "editor-media-picker__tile"
                            }
                            onClick={() => selectLibraryItem(item)}
                            aria-pressed={selected}
                          >
                            <span className="editor-media-picker__tile-badge">
                              {CATEGORY_LABEL[item.category]}
                            </span>
                            {item.kind === "image" ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={item.url} alt="" />
                            ) : (
                              <video
                                src={item.url}
                                muted
                                preload="metadata"
                              />
                            )}
                            <span className="editor-media-picker__tile-meta">
                              <strong dir="ltr" title={item.filename}>
                                {item.filename}
                              </strong>
                              <em>
                                {formatBytes(item.bytes)} ·{" "}
                                {new Date(item.updatedAt).toLocaleDateString(
                                  "fa-IR",
                                )}
                              </em>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          )}

          {previewUrl ? (
            <div className="editor-media-picker__fields">
              <Field
                id="editor-media-library-alt"
                label={kind === "video" ? "عنوان ویدیو" : "متن جایگزین (alt)"}
                value={alt}
                onChange={(e) => setAlt(e.target.value)}
              />
            </div>
          ) : null}
        </div>
      ) : null}

      {previewUrl ? (
        <div className="editor-media-picker__preview">
          <p className="admin-course-workspace__block-label">پیش‌نمایش</p>
          {kind === "image" ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={previewUrl} alt={alt || ""} />
          ) : (
            <video src={previewUrl} controls playsInline preload="metadata" />
          )}
          <code dir="ltr">{previewUrl}</code>
        </div>
      ) : null}

      {!canInsert ? (
        <p className="admin-page__hint">
          بعد از آپلود، انتخاب از کتابخانه، یا وارد کردن لینک، «درج در متن» را
          بزنید تا در پیش‌نمایش زنده دیده شود.
        </p>
      ) : null}
    </Dialog>
  );
}
