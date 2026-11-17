-- Phase 8.3: per-user lesson playback progress (Development additive).
-- Convenience resume/completion only — never entitlement or payment proof.

CREATE TABLE "LessonPlaybackProgress" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "positionSeconds" DECIMAL(12,3) NOT NULL,
    "durationSeconds" DECIMAL(12,3),
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "completedAt" TIMESTAMP(3),
    "revision" INTEGER NOT NULL DEFAULT 1,
    "videoAssetId" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LessonPlaybackProgress_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "LessonPlaybackProgress_userId_lessonId_key" ON "LessonPlaybackProgress"("userId", "lessonId");
CREATE INDEX "LessonPlaybackProgress_userId_courseId_idx" ON "LessonPlaybackProgress"("userId", "courseId");
CREATE INDEX "LessonPlaybackProgress_courseId_completed_idx" ON "LessonPlaybackProgress"("courseId", "completed");
CREATE INDEX "LessonPlaybackProgress_lessonId_idx" ON "LessonPlaybackProgress"("lessonId");

ALTER TABLE "LessonPlaybackProgress" ADD CONSTRAINT "LessonPlaybackProgress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LessonPlaybackProgress" ADD CONSTRAINT "LessonPlaybackProgress_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LessonPlaybackProgress" ADD CONSTRAINT "LessonPlaybackProgress_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;
