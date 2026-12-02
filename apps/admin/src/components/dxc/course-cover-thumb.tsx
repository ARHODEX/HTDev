"use client";

import { cn } from "@/utils";
import { useState } from "react";

export function CourseCoverThumb({
  src,
  title,
  className,
}: {
  src: string;
  title: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(!src);
  const mark = title.trim().slice(0, 1) || "•";

  if (failed) {
    return (
      <span
        className={cn(
          "grid size-11 shrink-0 place-items-center rounded-[8px] bg-brand-100 text-sm font-medium text-brand-700 dark:bg-brand-500/15 dark:text-brand-200",
          className,
        )}
        aria-hidden
      >
        {mark}
      </span>
    );
  }

  return (
    <span
      className={cn(
        "relative size-11 shrink-0 overflow-hidden rounded-[8px] bg-surface-muted",
        className,
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
        className="size-full object-cover"
        onError={() => setFailed(true)}
      />
    </span>
  );
}
