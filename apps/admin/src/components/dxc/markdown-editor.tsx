"use client";

import dynamic from "next/dynamic";
import { useLayoutEffect,
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ReactElement,
} from "react";
import {
  commands,
  type ICommand,
  type TextAreaTextApi,
} from "@uiw/react-md-editor";
import {
  EditorMediaPicker,
  type EditorMediaKind,
} from "./editor-media-picker";
import { MarkdownMediaTextarea } from "./markdown-media-textarea";
import "@uiw/react-md-editor/markdown-editor.css";
import "@uiw/react-markdown-preview/markdown.css";

const MDEditor = dynamic(() => import("@uiw/react-md-editor"), {
  ssr: false,
  loading: () => <div className="md-editor__loading">بارگذاری ویرایشگر…</div>,
});

const MarkdownPreview = dynamic(
  () => import("@uiw/react-markdown-preview").then((m) => m.default),
  { ssr: false },
);

function labelIcon(text: string): ReactElement {
  return <span className="md-editor__cmd-label">{text}</span>;
}

function withFa(cmd: ICommand, title: string): ICommand {
  return {
    ...cmd,
    buttonProps: {
      ...(cmd.buttonProps ?? {}),
      title,
      "aria-label": title,
    },
  };
}

function insertSnippet(api: TextAreaTextApi, snippet: string) {
  api.replaceSelection(snippet);
}

function insertAtTextarea(
  textarea: HTMLTextAreaElement,
  value: string,
  snippet: string,
  onChange: (next: string) => void,
) {
  const start = textarea.selectionStart ?? value.length;
  const end = textarea.selectionEnd ?? value.length;
  const next = `${value.slice(0, start)}${snippet}${value.slice(end)}`;
  onChange(next);
  requestAnimationFrame(() => {
    textarea.focus();
    const pos = start + snippet.length;
    textarea.setSelectionRange(pos, pos);
  });
}

function mediaSnippet(kind: EditorMediaKind, url: string, alt: string) {
  if (kind === "video") return `\n!video[${alt}](${url})\n`;
  return `\n![${alt}](${url})\n`;
}

function zharfaFaq(): ICommand {
  return {
    name: "zharfa-faq",
    keyCommand: "zharfa-faq",
    buttonProps: { "aria-label": "پرسش‌وپاسخ", title: "پرسش‌وپاسخ" },
    icon: labelIcon("پرسش"),
    execute: (state, api) => {
      const answer = state.selectedText || "پاسخ این پرسش";
      insertSnippet(api, `!faq[سؤال شما]\n${answer}\n!/faq\n`);
    },
  };
}

function zharfaCourse(): ICommand {
  return {
    name: "zharfa-course",
    keyCommand: "zharfa-course",
    buttonProps: { "aria-label": "کارت دوره", title: "کارت دوره" },
    icon: labelIcon("دوره"),
    execute: (_state, api) => {
      const slug = window.prompt("اسلاگ دوره", "clean-architecture");
      if (!slug) return;
      insertSnippet(api, `!course[${slug.trim()}]`);
    },
  };
}

type MediaOpeners = {
  openImage: (api: TextAreaTextApi) => void;
  openVideo: (api: TextAreaTextApi) => void;
};

function buildCommands(media: MediaOpeners): ICommand[] {
  const imageCmd: ICommand = {
    name: "zharfa-image",
    keyCommand: "zharfa-image",
    buttonProps: { "aria-label": "عکس", title: "درج تصویر" },
    icon: commands.image.icon ?? labelIcon("عکس"),
    execute: (_state, api) => media.openImage(api),
  };
  const videoCmd: ICommand = {
    name: "zharfa-video",
    keyCommand: "zharfa-video",
    buttonProps: { "aria-label": "ویدیو", title: "درج ویدیو" },
    icon: labelIcon("ویدیو"),
    execute: (_state, api) => media.openVideo(api),
  };

  return [
    withFa(commands.bold, "بولد"),
    withFa(commands.italic, "ایتالیک"),
    withFa(commands.strikethrough, "خط‌خورده"),
    withFa(commands.hr, "خط جداکننده"),
    commands.divider,
    withFa(commands.title1, "عنوان H1"),
    withFa(commands.title2, "عنوان H2"),
    withFa(commands.title3, "زیرعنوان H3"),
    withFa(commands.title4, "عنوان H4"),
    commands.divider,
    withFa(commands.link, "لینک"),
    withFa(commands.quote, "نقل‌قول"),
    withFa(commands.code, "کد درون‌خطی"),
    withFa(commands.codeBlock, "بلوک کد"),
    commands.divider,
    withFa(commands.unorderedListCommand, "فهرست"),
    withFa(commands.orderedListCommand, "فهرست شماره‌دار"),
    withFa(commands.checkedListCommand, "چک‌لیست"),
    commands.divider,
    withFa(commands.table, "جدول"),
    imageCmd,
    commands.divider,
    videoCmd,
    zharfaFaq(),
    zharfaCourse(),
  ];
}

const EXTRA_COMMANDS: ICommand[] = [
  withFa(commands.codeEdit, "فقط ویرایش"),
  withFa(commands.codeLive, "ویرایش + پیش‌نمایش"),
  withFa(commands.codePreview, "فقط پیش‌نمایش"),
  commands.divider,
  withFa(commands.fullscreen, "تمام‌صفحه"),
];

export function MarkdownEditor({
  id,
  name,
  label,
  value,
  onChange,
  rows = 16,
  required,
  minLength,
  maxLength = 60000,
  hint,
  dir = "rtl",
}: {
  id?: string;
  name?: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  hint?: string;
  dir?: "rtl" | "ltr" | "auto";
}) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const [pickerApi, setPickerApi] =
    useState<TextAreaTextApi | null>(null);
  const valueRef = useRef(value);
  useLayoutEffect(() => {
    valueRef.current = value;
  }, [value]);
  const [pickerKind, setPickerKind] = useState<EditorMediaKind | null>(null);
  const height = Math.max(360, rows * 24);

  const openImage = useCallback((api: TextAreaTextApi) => {
    setPickerApi(() => api);
    setPickerKind("image");
  }, []);
  const openVideo = useCallback((api: TextAreaTextApi) => {
    setPickerApi(() => api);
    setPickerKind("video");
  }, []);

  const toolbar = useMemo(
    () => buildCommands({ openImage, openVideo }),
    [openImage, openVideo],
  );

  function applyMedia(
    kind: EditorMediaKind,
    url: string,
    alt: string,
    api?: TextAreaTextApi | null,
  ) {
    const snippet = mediaSnippet(kind, url, alt);
    if (api) {
      insertSnippet(api, snippet);
      setPickerApi(null);
      return;
    }
    const textarea = document.getElementById(
      fieldId,
    ) as HTMLTextAreaElement | null;
    if (textarea) {
      insertAtTextarea(textarea, valueRef.current, snippet, onChange);
      return;
    }
    onChange(`${valueRef.current}${snippet}`);
  }

  async function uploadClipboardOrDrop(file: File) {
    const isVideo = file.type.startsWith("video/");
    const isImage = file.type.startsWith("image/");
    if (!isImage && !isVideo) return false;

    const kind: EditorMediaKind = isVideo ? "video" : "image";
    const body = new FormData();
    body.set("file", file);
    const endpoint =
      kind === "video"
        ? "/api/admin/uploads/lesson-video"
        : "/api/admin/uploads/image";
    const res = await fetch(endpoint, { method: "POST", body });
    const data = (await res.json()) as { url?: string; message?: string };
    if (!res.ok || !data.url) {
      window.alert(data.message || "بارگذاری رسانه ناموفق بود.");
      return true;
    }
    applyMedia(kind, data.url, kind === "video" ? "ویدیو" : "تصویر");
    return true;
  }

  return (
    <div className="md-editor">
      <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300" htmlFor={fieldId}>
        {label}
      </label>
      <div className="md-editor__shell" data-color-mode="dark">
        <MDEditor
          id={fieldId}
          value={value}
          onChange={(next) => onChange(next ?? "")}
          preview="live"
          direction={dir === "auto" ? "rtl" : dir}
          height={height}
          visibleDragbar
          highlightEnable={false}
          commands={toolbar}
          extraCommands={EXTRA_COMMANDS}
          textareaProps={{
            id: fieldId,
            name,
            required,
            minLength,
            maxLength,
            "aria-label": label,
            onPaste: (event) => {
              const file = event.clipboardData?.files?.[0];
              if (!file) return;
              event.preventDefault();
              void uploadClipboardOrDrop(file);
            },
            onDrop: (event) => {
              const file = event.dataTransfer?.files?.[0];
              if (!file) return;
              event.preventDefault();
              void uploadClipboardOrDrop(file);
            },
          }}
          components={{
            textarea: (textareaProps) => (
              <MarkdownMediaTextarea
                {...(textareaProps as ComponentProps<
                  typeof MarkdownMediaTextarea
                >)}
              />
            ),
            preview: (source) => (
              <div className="md-editor__preview" dir="rtl">
                <MarkdownPreview
                  source={source}
                  style={{ background: "transparent", color: "inherit" }}
                  wrapperElement={{ "data-color-mode": "dark" }}
                />
              </div>
            ),
          }}
        />
      </div>
      <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
        {hint ??
          "عکس و ویدیو از نوار ابزار یا با پیست/رها کردن فایل درج می‌شوند؛ در حالت ویرایش به‌صورت کارت دیده می‌شوند نه URL خام."}
      </p>

      <EditorMediaPicker
        open={pickerKind != null}
        kind={pickerKind ?? "image"}
        onClose={() => {
          setPickerKind(null);
          setPickerApi(null);
        }}
        onInsert={({ url, alt }) => {
          if (!pickerKind) return;
          applyMedia(pickerKind, url, alt, pickerApi);
        }}
      />
    </div>
  );
}
