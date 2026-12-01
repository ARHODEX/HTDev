"use client";

import { useLocale } from "next-intl";
import { translateAdminPayload } from "@/i18n/api-error";
import { copy } from "@/i18n/copy";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useEffect, useMemo, useState } from "react";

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

function CATEGORY_LABEL(locale: string): Record<MediaCategory, string> {
  return {
  covers: copy(locale, "m0b6d21cd93e0"),
  lessons: copy(locale, "m69752a5d5ef4"),
};
}

function CATEGORY_FILTERS(locale: string): { id: CategoryFilter; label: string }[] {
  return [
  { id: "all", label: copy(locale, "mbf742c5a3d64") },
  { id: "covers", label: copy(locale, "m0b6d21cd93e0") },
  { id: "lessons", label: copy(locale, "m69752a5d5ef4") },
];
}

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
  const locale = useLocale();

  const [tab, setTab] = useState<"upload" | "link" | "library">("upload");
  const [url, setUrl] = useState("");
  const [alt, setAlt] = useState(kind === "video" ? copy(locale, "m76d6c01aa106") : copy(locale, "mde5560842bdf"));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [library, setLibrary] = useState<LibraryItem[]>([]);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [libraryQuery, setLibraryQuery] = useState("");

  const pickerKey = open ? kind : null;
  const [previousPickerKey, setPreviousPickerKey] =
    useState<EditorMediaKind | null>(null);

  if (previousPickerKey !== pickerKey) {
    setPreviousPickerKey(pickerKey);

    if (open) {
      setTab("upload");
      setUrl("");
      setAlt(kind === "video" ? copy(locale, "m76d6c01aa106") : copy(locale, "mde5560842bdf"));
      setError(null);
      setBusy(false);
      setLibrary([]);
      setCategoryFilter("all");
      setLibraryQuery("");
    }
  }

  const libraryKey =
    open && tab === "library" ? kind : null;

  const [previousLibraryKey, setPreviousLibraryKey] =
    useState<EditorMediaKind | null>(null);

  if (previousLibraryKey !== libraryKey) {
    setPreviousLibraryKey(libraryKey);
    setLibraryLoading(libraryKey !== null);

    if (libraryKey !== null) {
      setError(null);
    }
  }

  useEffect(() => {
    if (!open || tab !== "library") return;
    let cancelled = false;
    const controller = new AbortController();
    void (async () => {
      try {
        const res = await fetch(`/api/admin/uploads/library?kind=${kind}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const data = (await res.json()) as {
          items?: LibraryItem[];
          message?: string;
        };
        if (!res.ok) {
          throw new Error(translateAdminPayload(data, locale, copy(locale, "mc3013b169a73")));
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
            err instanceof Error ? err.message : copy(locale, "mc3013b169a73"),
          );
        }
      } finally {
        if (!cancelled) setLibraryLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      controller.abort();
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
        item.url.toLowerCase().includes(q)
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
    for (const item of library) counts[item.category] += 1;
    return counts;
  }, [library]);

  const previewUrl = url.trim();
  const canInsert = Boolean(previewUrl);
  const title = kind === "video" ? copy(locale, "mb7244212b526") : copy(locale, "md6cefbbaba7d");

  async function uploadFile(file: File) {
    const max = kind === "video" ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
    if (file.size <= 0 || file.size > max) {
      setError(
        kind === "video"
          ? copy(locale, "mcccecf003004")
          : copy(locale, "m48e96456db06"),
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
      const data = (await res.json()) as { url?: string; message?: string; code?: string };
      if (!res.ok || !data.url) {
        throw new Error(translateAdminPayload(data, locale, copy(locale, "m3153b8fd4084")));
      }
      setUrl(data.url);
      setTab("link");
    } catch (err) {
      setError(err instanceof Error ? err.message : copy(locale, "m3153b8fd4084"));
    } finally {
      setBusy(false);
    }
  }

  function insert() {
    if (!canInsert) return;
    onInsert({
      url: previewUrl,
      alt: alt.trim() || (kind === "video" ? copy(locale, "m76d6c01aa106") : copy(locale, "mde5560842bdf")),
    });
    onClose();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !busy) onClose();
      }}
    >
      <DialogContent
        className="editor-media-picker max-h-[min(90vh,860px)] sm:max-w-[720px]"
        showCloseButton
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>

        <div className="grid max-h-[min(70vh,640px)] gap-3.5 overflow-auto">
          <div className="editor-media-picker__tabs" role="tablist">
            {(
              [
                ["upload", copy(locale, "me725aae2002d")],
                ["link", copy(locale, "m3d5159de29b6")],
                ["library", copy(locale, "mcbc131383ab9")],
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
            <p className="rounded-lg border border-error-200 bg-error-50 px-3 py-2 text-sm text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-300">
              {error}
            </p>
          ) : null}

          {tab === "upload" ? (
            <label className="editor-media-picker__drop">
              <strong>
                {busy
                  ? copy(locale, "m51617f693972")
                  : kind === "video"
                    ? copy(locale, "maeb0ffacce97")
                    : copy(locale, "ma2d2455118b5")}
              </strong>
              <span>
                {kind === "video"
                  ? copy(locale, "m86b6aba84b02")
                  : copy(locale, "md1eb21f7efe8")}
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
              <Field>
                <FieldLabel>
                  {kind === "video" ? copy(locale, "mb698cfb02238") : copy(locale, "mfb806ced86bd")}
                </FieldLabel>
                <Input
                  dir="ltr"
                  className="font-mono text-sm"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder={
                    kind === "video"
                      ? copy(locale, "mecef6efb8b73")
                      : "/media/covers/…"
                  }
                />
              </Field>
              <Field>
                <FieldLabel>
                  {kind === "video" ? copy(locale, "mceee8731c8d6") : copy(locale, "mf729429c0afc")}
                </FieldLabel>
                <Input value={alt} onChange={(e) => setAlt(e.target.value)} />
              </Field>
            </div>
          ) : null}

          {tab === "library" ? (
            <div className="editor-media-picker__library">
              <div className="editor-media-picker__library-toolbar">
                <div
                  className="editor-media-picker__filters"
                  role="toolbar"
                  aria-label={copy(locale, "mbe879f3c7c2d")}
                >
                  {CATEGORY_FILTERS(locale).map((filter) => {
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
                        <em>{count.toLocaleString(locale === "en" ? "en-US" : "fa-IR")}</em>
                      </button>
                    );
                  })}
                </div>
                <Input
                  type="search"
                  value={libraryQuery}
                  onChange={(e) => setLibraryQuery(e.target.value)}
                  placeholder={copy(locale, "mbe5e1fe33a25")}
                  disabled={libraryLoading || library.length === 0}
                />
              </div>

              {libraryLoading ? (
                <p className="text-sm text-gray-500">{copy(locale, "m7faa84a02852")}</p>
              ) : library.length === 0 ? (
                <p className="text-sm text-gray-500">
                  {copy(locale, "m40305cdbd943")}</p>
              ) : filteredLibrary.length === 0 ? (
                <p className="text-sm text-gray-500">
                  {copy(locale, "m5672ef62cd1d")}</p>
              ) : (
                <div className="editor-media-picker__groups">
                  {groupedLibrary.map((group) => (
                    <section
                      key={group.category}
                      className="editor-media-picker__group"
                    >
                      <header className="editor-media-picker__group-head">
                        <h3>{CATEGORY_LABEL(locale)[group.category]}</h3>
                        <span>
                          {group.items.length.toLocaleString(locale === "en" ? "en-US" : "fa-IR")} {copy(locale, "mf3418b3a2d50")}</span>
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
                                onClick={() => setUrl(item.url)}
                                aria-pressed={selected}
                              >
                                <span className="editor-media-picker__tile-badge">
                                  {CATEGORY_LABEL(locale)[item.category]}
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
                                    {new Date(
                                      item.updatedAt,
                                    ).toLocaleDateString("fa-IR")}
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
                <Field>
                  <FieldLabel>
                    {kind === "video" ? copy(locale, "mceee8731c8d6") : copy(locale, "mf729429c0afc")}
                  </FieldLabel>
                  <Input
                    value={alt}
                    onChange={(e) => setAlt(e.target.value)}
                  />
                </Field>
              ) : null}
            </div>
          ) : null}

          {previewUrl ? (
            <div className="editor-media-picker__preview">
              <p className="text-xs font-semibold tracking-wide text-gray-500 uppercase">
                {copy(locale, "maae3833000f8")}</p>
              {kind === "image" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previewUrl} alt={alt || ""} />
              ) : (
                <video
                  src={previewUrl}
                  controls
                  playsInline
                  preload="metadata"
                />
              )}
            </div>
          ) : null}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={onClose}
          >
            {copy(locale, "m106dfb4e0f62")}</Button>
          <Button
            type="button"
            disabled={busy || !canInsert}
            onClick={insert}
          >
            {copy(locale, "mff5ffcbc6b5f")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
