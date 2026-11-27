import { afterEach, describe, expect, it, vi } from "vitest";
import { SmsIrMessagingProvider } from "./sms-ir-messaging.provider";

function mockPrisma(entries: Record<string, { valuePlain?: string; valueEncrypted?: string; isSecret?: boolean }> = {}) {
  return {
    systemConfigEntry: {
      findUnique: vi.fn(async ({ where }: { where: { key: string } }) => {
        const row = entries[where.key];
        if (!row) return null;
        return {
          key: where.key,
          isSecret: row.isSecret ?? false,
          valuePlain: row.valuePlain ?? null,
          valueEncrypted: row.valueEncrypted ?? null,
        };
      }),
    },
  } as never;
}

describe("SmsIrMessagingProvider", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("sends OTPs through SMS.ir Verify using the configured template", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("SMS_IR_API_KEY", "test-api-key");
    vi.stubEnv("SMS_IR_OTP_TEMPLATE_ID", "1234");
    vi.stubEnv("SMS_IR_OTP_PARAMETER_NAME", "OTP_CODE");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ status: 1, message: "موفق" }), {
        status: 200,
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await new SmsIrMessagingProvider(mockPrisma()).sendVerificationCode({
      to: "09121234567",
      code: "004281",
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.sms.ir/v1/send/verify",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          "X-API-KEY": "test-api-key",
        }),
        body: JSON.stringify({
          mobile: "09121234567",
          templateId: 1234,
          parameters: [{ name: "OTP_CODE", value: "004281" }],
        }),
      }),
    );
  });

  it("surfaces SMS.ir failures instead of treating them as successful sends", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("SMS_IR_API_KEY", "test-api-key");
    vi.stubEnv("SMS_IR_OTP_TEMPLATE_ID", "1234");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ status: 0, message: "failed" }), {
          status: 200,
        }),
      ),
    );

    await expect(
      new SmsIrMessagingProvider(mockPrisma()).sendVerificationCode({
        to: "09121234567",
        code: "004281",
      }),
    ).rejects.toThrow("ارسال پیامک تایید ناموفق بود");
  });

  it("uses database template when env template is empty", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("SMS_IR_API_KEY", "test-api-key");
    vi.stubEnv("SMS_IR_OTP_TEMPLATE_ID", "");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ status: 1 }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await new SmsIrMessagingProvider(
      mockPrisma({
        "sms.sms_ir.otp_template_id": { valuePlain: "9999" },
        "sms.sms_ir.otp_parameter_name": { valuePlain: "CODE" },
      }),
    ).sendVerificationCode({ to: "09121234567", code: "123456" });

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.sms.ir/v1/send/verify",
      expect.objectContaining({
        body: JSON.stringify({
          mobile: "09121234567",
          templateId: 9999,
          parameters: [{ name: "CODE", value: "123456" }],
        }),
      }),
    );
  });

  it("rejects DEV OTP in production only when ALLOW_INSECURE_HTTP is set and SMS is unset", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ALLOW_INSECURE_HTTP", "true");
    vi.stubEnv("SMS_IR_API_KEY", "");
    vi.stubEnv("SMS_IR_OTP_TEMPLATE_ID", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      new SmsIrMessagingProvider(mockPrisma()).sendVerificationCode({
        to: "09120000000",
        code: "654321",
      }),
    ).rejects.toThrow(/پیکربندی نشده/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses OTP send in production without SMS and without ALLOW_INSECURE_HTTP", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ALLOW_INSECURE_HTTP", "false");
    vi.stubEnv("SMS_IR_API_KEY", "");
    vi.stubEnv("SMS_IR_OTP_TEMPLATE_ID", "");

    await expect(
      new SmsIrMessagingProvider(mockPrisma()).sendVerificationCode({
        to: "09120000000",
        code: "654321",
      }),
    ).rejects.toThrow(/پیکربندی نشده/);
  });
  it("sanitizes network and timeout errors", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("SMS_IR_API_KEY", "test-api-key");
    vi.stubEnv("SMS_IR_OTP_TEMPLATE_ID", "1234");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("provider-secret")));
    await expect(new SmsIrMessagingProvider(mockPrisma()).sendVerificationCode({ to: "09121234567", code: "004281" }))
      .rejects.toMatchObject({ status: 503, response: { code: "SMS_UNAVAILABLE" } });
  });

});
