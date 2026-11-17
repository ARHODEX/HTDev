"use client";

import { useState } from "react";
import { Button, Dialog } from "@zharfa/ui";
import { DxVodPlayer } from "./dx-vod-player";

/**
 * Thin dialog wrapper around the canonical DxVodPlayer progressive adapter.
 * Prefer AuthorizedLessonWatch for course syllabus / catalog journeys.
 */
export function ProgressiveLessonWatch({
  src,
  title,
  courseId,
  lessonId,
}: {
  src: string;
  title: string;
  courseId: string;
  lessonId: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button type="button" variant="secondary" onClick={() => setOpen(true)}>
        مشاهده
      </Button>
      <Dialog
        open={open}
        title={title}
        indexLabel={<span className="disinab-dialog__badge">پخش</span>}
        footnote={null}
        cancelLabel="بستن"
        onCancel={() => setOpen(false)}
        className="lesson-dialog lesson-dialog--dx-vod disinab-dialog"
      >
        {open ? (
          <DxVodPlayer
            mode="progressive"
            courseId={courseId}
            lessonId={lessonId}
            src={src}
            title={title}
            onClose={() => setOpen(false)}
          />
        ) : null}
      </Dialog>
    </>
  );
}
