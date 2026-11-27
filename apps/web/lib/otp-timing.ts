export type OtpTiming = {
  expiresAt: string;
  resendAvailableAt: string;
  serverTime: string;
};

export function otpSeconds(deadline: string, serverTime: string, elapsedMs: number): number {
  const remaining = Date.parse(deadline) - Date.parse(serverTime) - Math.max(0, elapsedMs);
  return Number.isFinite(remaining) ? Math.max(0, Math.ceil(remaining / 1000)) : 0;
}

export function otpCountdown(seconds: number): string {
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`
    .replace(/\d/g, (digit) => "۰۱۲۳۴۵۶۷۸۹"[Number(digit)]!);
}
