"use client";

import { useLocale } from "next-intl";
import { copy } from "@/i18n/copy";
import {
  forwardRef,
  useCallback,
  useMemo,
  useRef,
  type ChangeEvent,
  type TextareaHTMLAttributes,
} from "react";

type TextSegment = { type: "text"; value: string };
type ImageSegment = { type: "image"; alt: string; src: string };
type VideoSegment = { type: "video"; alt: string; src: string };
export type MarkdownSegment = TextSegment | ImageSegment | VideoSegment;

const IMAGE_LINE_RE = /^!\[([^\]]*)\]\(([^)\s]+)\)\s*$/;
const VIDEO_LINE_RE = /^!video\[([^\]]*)\]\(([^)\s]+)\)\s*$/;

export function splitMarkdownMedia(markdown: string): MarkdownSegment[] {
  const lines = markdown.split("\n");
  const segments: MarkdownSegment[] = [];
  let buffer: string[] = [];

  const flush = () => {
    if (buffer.length === 0) return;
    segments.push({ type: "text", value: buffer.join("\n") });
    buffer = [];
  };

  for (const line of lines) {
    const image = line.match(IMAGE_LINE_RE);
    if (image) {
      flush();
      segments.push({ type: "image", alt: image[1] ?? "", src: image[2] ?? "" });
      continue;
    }
    const video = line.match(VIDEO_LINE_RE);
    if (video) {
      flush();
      segments.push({ type: "video", alt: video[1] ?? "", src: video[2] ?? "" });
      continue;
    }
    buffer.push(line);
  }

  flush();
  if (segments.length === 0) {
    segments.push({ type: "text", value: "" });
  }
  return segments;
}

export function joinMarkdownMedia(segments: MarkdownSegment[]): string {
  return segments
    .map((segment) => {
      if (segment.type === "text") return segment.value;
      if (segment.type === "image") {
        return `![${segment.alt}](${segment.src})`;
      }
      return `!video[${segment.alt}](${segment.src})`;
    })
    .join("\n");
}

function segmentLength(segment: MarkdownSegment): number {
  if (segment.type === "text") return segment.value.length;
  if (segment.type === "image") {
    return `![${segment.alt}](${segment.src})`.length;
  }
  return `!video[${segment.alt}](${segment.src})`.length;
}

function offsetForSegment(
  segments: MarkdownSegment[],
  index: number,
): number {
  let offset = 0;
  for (let i = 0; i < index; i += 1) {
    offset += segmentLength(segments[i]!);
    if (i < segments.length - 1) offset += 1; // joining newline
  }
  return offset;
}

type Props = TextareaHTMLAttributes<HTMLTextAreaElement>;

/**
 * MDEditor textarea replacement: keeps a real textarea for toolbar commands,
 * and when the markdown contains image/video lines, renders them as visual
 * embeds inline with editable text chunks.
 */
export const MarkdownMediaTextarea = forwardRef<HTMLTextAreaElement, Props>(
  function MarkdownMediaTextarea(props, ref) {
  const locale = useLocale();

    const {
      value,
      onChange,
      onInput,
      className,
      style,
      onScroll,
      ...rest
    } = props;
    const markdown = String(value ?? "");
    const segments = useMemo(() => splitMarkdownMedia(markdown), [markdown]);
    const hasMedia = segments.some((segment) => segment.type !== "text");
    const masterRef = useRef<HTMLTextAreaElement | null>(null);
    const focusedChunk = useRef<number | null>(null);

    const setMasterRef = useCallback(
      (node: HTMLTextAreaElement | null) => {
        masterRef.current = node;
        if (typeof ref === "function") ref(node);
        else if (ref) ref.current = node;
      },
      [ref],
    );

    const emit = useCallback(
      (next: string) => {
        const master = masterRef.current;
        if (master && master.value !== next) {
          master.value = next;
        }
        const event = {
          target: master ?? { value: next },
          currentTarget: master ?? { value: next },
        } as unknown as ChangeEvent<HTMLTextAreaElement>;
        onChange?.(event);
      },
      [onChange],
    );

    const syncMasterSelection = useCallback(
      (chunkIndex: number, start: number, end: number) => {
        const master = masterRef.current;
        if (!master) return;
        const base = offsetForSegment(segments, chunkIndex);
        const nextStart = base + start;
        const nextEnd = base + end;
        try {
          master.setSelectionRange(nextStart, nextEnd);
        } catch {
          /* ignore invalid ranges while value syncs */
        }
      },
      [segments],
    );

    if (!hasMedia) {
      return (
        <textarea
          {...rest}
          ref={setMasterRef}
          className={className}
          style={style}
          value={value}
          onChange={onChange}
          onInput={onInput}
          onScroll={onScroll}
        />
      );
    }

    return (
      <div className="md-editor__compose">
        <div className="md-editor__compose-blocks">
          {segments.map((segment, index) => {
            if (segment.type === "text") {
              const rows = Math.max(2, segment.value.split("\n").length);
              return (
                <textarea
                  key={`text-${index}`}
                  className="md-editor__compose-chunk"
                  value={segment.value}
                  rows={rows}
                  spellCheck={false}
                  aria-label={copy(locale, "m79c7e33c342d")}
                  onFocus={() => {
                    focusedChunk.current = index;
                    syncMasterSelection(index, 0, 0);
                  }}
                  onSelect={(event) => {
                    focusedChunk.current = index;
                    const target = event.currentTarget;
                    syncMasterSelection(
                      index,
                      target.selectionStart,
                      target.selectionEnd,
                    );
                  }}
                  onChange={(event) => {
                    const nextSegments = segments.map((item, itemIndex) =>
                      itemIndex === index
                        ? { type: "text" as const, value: event.target.value }
                        : item,
                    );
                    emit(joinMarkdownMedia(nextSegments));
                  }}
                />
              );
            }

            if (segment.type === "image") {
              return (
                <figure key={`image-${index}`} className="md-editor__embed">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={segment.src} alt={segment.alt || ""} />
                  <figcaption className="md-editor__embed-meta">
                    <span>{segment.alt || copy(locale, "mde5560842bdf")}</span>
                    <code dir="ltr">{segment.src}</code>
                    <button
                      type="button"
                      className="md-editor__embed-remove"
                      onClick={() => {
                        emit(
                          joinMarkdownMedia(
                            segments.filter((_, itemIndex) => itemIndex !== index),
                          ),
                        );
                      }}
                    >
                      {copy(locale, "mc93dd80afef2")}</button>
                  </figcaption>
                </figure>
              );
            }

            return (
              <figure
                key={`video-${index}`}
                className="md-editor__embed md-editor__embed--video"
              >
                <video
                  src={segment.src}
                  controls
                  playsInline
                  preload="metadata"
                />
                <figcaption className="md-editor__embed-meta">
                  <span>{segment.alt || copy(locale, "m76d6c01aa106")}</span>
                  <code dir="ltr">{segment.src}</code>
                  <button
                    type="button"
                    className="md-editor__embed-remove"
                    onClick={() => {
                      emit(
                        joinMarkdownMedia(
                          segments.filter((_, itemIndex) => itemIndex !== index),
                        ),
                      );
                    }}
                  >
                    {copy(locale, "mfe2af2ab4dea")}</button>
                </figcaption>
              </figure>
            );
          })}
        </div>

        <textarea
          {...rest}
          ref={setMasterRef}
          className={["md-editor__compose-master", className]
            .filter(Boolean)
            .join(" ")}
          style={style}
          value={value}
          tabIndex={-1}
          aria-hidden
          onChange={onChange}
          onInput={(event) => {
            onInput?.(event);
            onChange?.(
              event as unknown as ChangeEvent<HTMLTextAreaElement>,
            );
          }}
          onScroll={onScroll}
        />
      </div>
    );
  },
);
