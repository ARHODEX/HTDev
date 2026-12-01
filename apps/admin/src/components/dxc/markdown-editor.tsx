"use client";

import { useLocale } from "next-intl";
import { translateAdminPayload } from "@/i18n/api-error";
import { copy } from "@/i18n/copy";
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

function EditorLoading() {
  const locale = useLocale();
  return <div className="md-editor__loading">{copy(locale, "m602959a10247")}</div>;
}

const MDEditor = dynamic(() => import("@uiw/react-md-editor"), {
  ssr: false,
  loading: () => <EditorLoading />,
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

function zharfaFaq(locale: string): ICommand {
  return {
    name: "zharfa-faq",
    keyCommand: "zharfa-faq",
    buttonProps: { "aria-label": copy(locale, "mad49201546b4"), title: copy(locale, "mad49201546b4") },
    icon: labelIcon(copy(locale, "m169f6ec8c3d4")),
    execute: (state, api) => {
      const answer = state.selectedText || copy(locale, "m6c00ac4ee1d0");
      insertSnippet(api, copy(locale, "mf09894d37673", { v0: answer }));
    },
  };
}

function zharfaCourse(locale: string): ICommand {
  return {
    name: "zharfa-course",
    keyCommand: "zharfa-course",
    buttonProps: { "aria-label": copy(locale, "m6537fb5e691c"), title: copy(locale, "m6537fb5e691c") },
    icon: labelIcon(copy(locale, "m053abf8d2b90")),
    execute: (_state, api) => {
      const slug = window.prompt(copy(locale, "m8e71182c17cc"), "clean-architecture");
      if (!slug) return;
      insertSnippet(api, `!course[${slug.trim()}]`);
    },
  };
}

type MediaOpeners = {
  openImage: (api: TextAreaTextApi) => void;
  openVideo: (api: TextAreaTextApi) => void;
};

function buildCommands(locale: string, media: MediaOpeners): ICommand[] {
  const imageCmd: ICommand = {
    name: "zharfa-image",
    keyCommand: "zharfa-image",
    buttonProps: { "aria-label": copy(locale, "me682d1ad8da3"), title: copy(locale, "mdfca3899d18b") },
    icon: commands.image.icon ?? labelIcon(copy(locale, "me682d1ad8da3")),
    execute: (_state, api) => media.openImage(api),
  };
  const videoCmd: ICommand = {
    name: "zharfa-video",
    keyCommand: "zharfa-video",
    buttonProps: { "aria-label": copy(locale, "m76d6c01aa106"), title: copy(locale, "mf7651e7e6890") },
    icon: labelIcon(copy(locale, "m76d6c01aa106")),
    execute: (_state, api) => media.openVideo(api),
  };

  return [
    withFa(commands.bold, copy(locale, "m0d6b43013a68")),
    withFa(commands.italic, copy(locale, "m3164c9b61ca7")),
    withFa(commands.strikethrough, copy(locale, "mdf1bdcca1fde")),
    withFa(commands.hr, copy(locale, "ma5c702090808")),
    commands.divider,
    withFa(commands.title1, copy(locale, "m7a6646a50b36")),
    withFa(commands.title2, copy(locale, "meaa12494f9a2")),
    withFa(commands.title3, copy(locale, "m328204feb30e")),
    withFa(commands.title4, copy(locale, "mca552bfe127e")),
    commands.divider,
    withFa(commands.link, copy(locale, "m3d5159de29b6")),
    withFa(commands.quote, copy(locale, "ma8b30047cb87")),
    withFa(commands.code, copy(locale, "md8008707d79d")),
    withFa(commands.codeBlock, copy(locale, "ma4ed1923c6de")),
    commands.divider,
    withFa(commands.unorderedListCommand, copy(locale, "md0a83471114b")),
    withFa(commands.orderedListCommand, copy(locale, "maf6e82b25172")),
    withFa(commands.checkedListCommand, copy(locale, "mf74b46eadf8c")),
    commands.divider,
    withFa(commands.table, copy(locale, "mdce434d56a32")),
    imageCmd,
    commands.divider,
    videoCmd,
    zharfaFaq(locale),
    zharfaCourse(locale),
  ];
}

function EXTRA_COMMANDS(locale: string): ICommand[] {
  return [
  withFa(commands.codeEdit, copy(locale, "md1cf3c26b229")),
  withFa(commands.codeLive, copy(locale, "mb211293739ff")),
  withFa(commands.codePreview, copy(locale, "m47908419a027")),
  commands.divider,
  withFa(commands.fullscreen, copy(locale, "m72aa3a0e3425")),
];
}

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
  const locale = useLocale();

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
    () => buildCommands(locale, { openImage, openVideo }),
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
    const data = (await res.json()) as { url?: string; message?: string; code?: string };
    if (!res.ok || !data.url) {
      window.alert(translateAdminPayload(data, locale, copy(locale, "mad48aaee4de1")));
      return true;
    }
    applyMedia(kind, data.url, kind === "video" ? copy(locale, "m76d6c01aa106") : copy(locale, "mde5560842bdf"));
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
          extraCommands={EXTRA_COMMANDS(locale)}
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
          copy(locale, "m31f7d63ef355")}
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
