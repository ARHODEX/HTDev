import type { PrismaClient } from "@zharfa/database";
import {
  decryptSystemSecret,
  isSystemConfigEncryptionReady,
} from "./system-config-crypto";

/**
 * Shared hybrid resolve: env wins, then SystemConfigEntry, then default.
 * Used by runtime consumers that must not depend on SystemConfigService
 * (avoids Nest module cycles with Identity).
 */
export async function resolveHybridString(
  prisma: PrismaClient,
  opts: {
    key: string;
    envKey: string;
    defaultValue?: string | null;
  },
): Promise<{ value: string | null; source: "environment" | "database" | "default" | "missing" }> {
  const env = process.env[opts.envKey]?.trim();
  if (env) return { value: env, source: "environment" };

  const row = await prisma.systemConfigEntry.findUnique({
    where: { key: opts.key },
  });
  if (row?.isSecret && row.valueEncrypted) {
    if (!isSystemConfigEncryptionReady()) {
      return { value: null, source: "missing" };
    }
    const plain = decryptSystemSecret(row.valueEncrypted);
    if (plain?.trim()) return { value: plain.trim(), source: "database" };
  } else if (row?.valuePlain != null && row.valuePlain !== "") {
    return { value: row.valuePlain, source: "database" };
  }

  if (opts.defaultValue != null && opts.defaultValue !== "") {
    return { value: opts.defaultValue, source: "default" };
  }
  return { value: null, source: "missing" };
}

export async function resolveSmsIrRuntimeConfig(prisma: PrismaClient) {
  const [apiKey, templateId, parameterName] = await Promise.all([
    resolveHybridString(prisma, {
      key: "sms.sms_ir.api_key",
      envKey: "SMS_IR_API_KEY",
    }),
    resolveHybridString(prisma, {
      key: "sms.sms_ir.otp_template_id",
      envKey: "SMS_IR_OTP_TEMPLATE_ID",
    }),
    resolveHybridString(prisma, {
      key: "sms.sms_ir.otp_parameter_name",
      envKey: "SMS_IR_OTP_PARAMETER_NAME",
      defaultValue: "CODE",
    }),
  ]);

  return {
    apiKey: apiKey.value,
    templateId: templateId.value,
    parameterName: parameterName.value || "CODE",
    sources: {
      apiKey: apiKey.source,
      templateId: templateId.source,
      parameterName: parameterName.source,
    },
  };
}
