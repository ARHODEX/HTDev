import { expect, it } from "vitest";
import { AUTH_COPY } from "./auth-copy";
it("keeps reviewed authentication actions and recovery wording distinct", () => {
  expect(AUTH_COPY.loginTitle).toBe("ورود به حساب کاربری");
  expect(AUTH_COPY.registerTitle).toBe("ایجاد حساب کاربری");
  expect(AUTH_COPY.expired).toBe("اعتبار کد به پایان رسیده است.");
  expect(AUTH_COPY.verifyLogin).not.toBe(AUTH_COPY.requestCode);
  expect(AUTH_COPY.invalidSession).toContain("کد جدید دریافت کنید");
  expect(Object.values(AUTH_COPY).join(" ")).not.toMatch(/ارسال شد|موفقیت‌آمیز|OTP|SMS/);
});
