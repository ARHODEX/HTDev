/**
 * Identity normalization helpers — pure functions, safe to unit-test.
 */

/** Iranian mobile: 09XXXXXXXXX after normalization */
const IR_MOBILE_RE = /^09\d{9}$/;

export function normalizeDigits(raw: string): string {
  return raw.replace(/[۰-۹٠-٩]/g, (digit) =>
    String("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩".indexOf(digit) % 10),
  );
}

/**
 * Normalize Iranian phone numbers to local 09XXXXXXXXX form.
 * Accepts: 0912..., +98912..., 0098912..., 98912..., with spaces/dashes.
 */
export function normalizePhone(raw: string): string | null {
  let digits = normalizeDigits(raw).replace(/[\s\-\(\)]/g, "").trim();
  if (!digits) return null;

  if (digits.startsWith("+98")) {
    digits = "0" + digits.slice(3);
  } else if (digits.startsWith("0098")) {
    digits = "0" + digits.slice(4);
  } else if (digits.startsWith("98") && digits.length === 12) {
    digits = "0" + digits.slice(2);
  }

  if (!IR_MOBILE_RE.test(digits)) {
    return null;
  }
  return digits;
}

export function isValidPhone(raw: string): boolean {
  return normalizePhone(raw) !== null;
}
