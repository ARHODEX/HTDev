/** Allowed client-submitted event names (business/financial events are server-only). */
export const CLIENT_EVENT_NAMES = [
  "page_view",
  "landing_page_view",
  "search_submitted",
  "course_card_clicked",
  "course_viewed",
  "journal_article_opened",
  "topic_selected",
  "category_selected",
  "faq_opened",
  "checkout_started",
  "signup_started",
  "heartbeat",
] as const;

export type ClientEventName = (typeof CLIENT_EVENT_NAMES)[number];

export const SERVER_EVENT_NAMES = [
  "signup_completed",
  "login_completed",
  "payment_succeeded",
  "payment_failed",
  "course_enrolled",
] as const;

export const ONLINE_WINDOW_MS = 5 * 60 * 1000;
export const MAX_BATCH_EVENTS = 20;
export const MAX_PATH_LEN = 500;
export const MAX_META_BYTES = 2048;
