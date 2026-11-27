export const VIDEO_TRANSCODE_JOB = "video-transcode";
export const ZHARFA_VIDEO_QUEUE = "zharfa-video";

export type VideoTranscodeJobData = {
  correlationId?: string;
  processingJobId: string;
  videoAssetId: string;
  idempotencyKey: string;
};
