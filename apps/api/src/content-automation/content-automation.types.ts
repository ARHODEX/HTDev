/** Dedicated queue so SpotPlayer/video workers never claim these jobs. */
export const CONTENT_JOBS_QUEUE = "zharfa-content";
export const CONTENT_WEEKLY_JOB = "content-weekly-batch";
export const CONTENT_WEEKLY_JOB_ID = "content-weekly-batch-repeat";

export type ContentWeeklyJobData = {
  triggeredBy: "schedule" | "admin" | "internal";
  limit?: number;
  autoPublish?: boolean;
};
