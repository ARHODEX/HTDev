import { describe, expect, it } from "vitest";
import {
  isValidPhone,
  normalizeDigits,
  normalizePhone,
} from "./normalization";

describe("normalizeDigits", () => {
  it("converts Persian and Arabic numerals to ASCII", () => {
    expect(normalizeDigits("۰۰۴۲۸۱")).toBe("004281");
    expect(normalizeDigits("٠٠٤٢٨١")).toBe("004281");
  });
});

describe("normalizePhone", () => {
  it("accepts local Iranian mobiles", () => {
    expect(normalizePhone("09121234567")).toBe("09121234567");
  });

  it("normalizes +98 and 0098 prefixes", () => {
    expect(normalizePhone("+98 912 123 4567")).toBe("09121234567");
    expect(normalizePhone("00989121234567")).toBe("09121234567");
    expect(normalizePhone("989121234567")).toBe("09121234567");
  });

  it("normalizes Persian and Arabic numerals", () => {
    expect(normalizePhone("۰۹۱۲۱۲۳۴۵۶۷")).toBe("09121234567");
    expect(normalizePhone("٠٩١٢١٢٣٤٥٦٧")).toBe("09121234567");
  });

  it("rejects invalid lengths", () => {
    expect(normalizePhone("091212345")).toBeNull();
    expect(normalizePhone("02188776655")).toBeNull();
    expect(isValidPhone("not-a-phone")).toBe(false);
  });
});
