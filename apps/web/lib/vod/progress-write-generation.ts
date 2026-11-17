/**
 * M-85-R3 — unified write generation ownership.
 * Every progress write (periodic, pause, ended, finalize) takes a generation.
 * Only the latest generation may mutate local revision / saved position / status.
 */

export type ProgressPersistStatus =
  | "loading"
  | "unavailable"
  | "idle"
  | "saving"
  | "saved"
  | "error";

export const PROGRESS_PERSIST_STATUS_LABEL: Record<
  ProgressPersistStatus,
  string
> = {
  loading: "در حال بارگذاری پیشرفت…",
  unavailable: "پیشرفت در دسترس نیست — پخش ادامه دارد",
  idle: "",
  saving: "در حال ذخیرهٔ پیشرفت…",
  saved: "پیشرفت ذخیره شد",
  error: "پیشرفت ذخیره نشد — دوباره تلاش کنید",
};

/** True only when this write still owns the latest generation. */
export function isCurrentWriteGeneration(
  writeGen: number,
  currentGen: number,
): boolean {
  return writeGen === currentGen && writeGen > 0;
}

/**
 * Decide whether a completed write may apply local state / status.
 * Stale generations never apply success or failure to UI/refs.
 */
export function shouldApplyWriteOutcome(input: {
  writeGen: number;
  currentGen: number;
}): boolean {
  return isCurrentWriteGeneration(input.writeGen, input.currentGen);
}

/**
 * Map a settled write outcome to persist status for the owning generation.
 * Ambiguous network failure → error (not saved), never "saved".
 */
export function statusAfterWriteOutcome(input: {
  ok: boolean;
  unresolved?: string | null;
}): ProgressPersistStatus {
  if (input.ok) return "saved";
  // timeout / deadline / conflict_preserved / error — never "saved".
  // Ambiguous PUT timeout is not proof of non-commit, but also not proof of save.
  return "error";
}

export function statusAfterLoadOutcome(input: {
  ok: boolean;
  reason?: string;
}): ProgressPersistStatus {
  if (input.ok) return "idle";
  if (input.reason === "aborted") return "loading";
  return "unavailable";
}
