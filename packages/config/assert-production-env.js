/**
 * Fail-fast production boot checks shared by API / worker / web.
 * No dependencies — plain ESM for Docker and Node 20+.
 */

const WEAK_SECRETS = new Set([
  "",
  "change-me-in-local-dev-only",
  "change-me-otp-pepper-local-only",
  "changeme",
  "secret",
  "password",
]);

function isTruthyFlag(value) {
  return value === "true" || value === "1";
}

function requireHttpsUrl(name, value, allowHttp = false) {
  if (!value || !value.trim()) {
    return `${name} is required in production`;
  }
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" && !(allowHttp && url.protocol === "http:")) {
      return `${name} must use https in production (got ${url.protocol})`;
    }
  } catch {
    return `${name} is not a valid URL`;
  }
  return null;
}

/**
 * @param {"api" | "worker" | "web"} role
 * @param {NodeJS.ProcessEnv} [env]
 */
export function assertProductionEnv(role, env = process.env) {
  if (env.NODE_ENV !== "production") return;

  /** @type {string[]} */
  const errors = [];
  const allowHttp = isTruthyFlag(env.ALLOW_INSECURE_HTTP);

  if (isTruthyFlag(env.PAYMENT_MOCK_HOOKS)) {
    errors.push("PAYMENT_MOCK_HOOKS must be false in production");
  }
  if (isTruthyFlag(env.SPOTPLAYER_MOCK_HOOKS)) {
    errors.push("SPOTPLAYER_MOCK_HOOKS must be false in production");
  }
  if (isTruthyFlag(env.SPOTPLAYER_MOCK_FAIL)) {
    errors.push("SPOTPLAYER_MOCK_FAIL must be false in production");
  }

  const secrets = ["SESSION_SECRET"];
  if (role !== "worker") secrets.push("INTERNAL_SECURITY_TOKEN");
  if (role === "api") secrets.push("OTP_PEPPER");
  for (const key of secrets) {
    const raw = (env[key] ?? "").trim();
    if (!raw || WEAK_SECRETS.has(raw) || raw.length < 24) {
      errors.push(
        `${key} must be set to a strong unique secret (≥24 chars) in production`,
      );
    }
  }

  if (env.SESSION_SECRET?.trim() === env.OTP_PEPPER?.trim()) {
    errors.push("SESSION_SECRET and OTP_PEPPER must be different");
  }
  if (env.SESSION_SECRET?.trim() === env.INTERNAL_SECURITY_TOKEN?.trim()) {
    errors.push("INTERNAL_SECURITY_TOKEN must not equal SESSION_SECRET");
  }

  const webOriginErr = requireHttpsUrl("WEB_ORIGIN", env.WEB_ORIGIN, allowHttp);
  if (webOriginErr) errors.push(webOriginErr);

  const siteErr = requireHttpsUrl(
    "NEXT_PUBLIC_SITE_URL",
    env.NEXT_PUBLIC_SITE_URL || env.WEB_ORIGIN,
    allowHttp,
  );
  if (siteErr) errors.push(siteErr);

  if (role === "api" || role === "web") {
    const apiPublicErr = requireHttpsUrl(
      "API_PUBLIC_URL",
      env.API_PUBLIC_URL,
      allowHttp,
    );
    if (apiPublicErr) errors.push(apiPublicErr);
  }

  if (role === "api" || role === "worker") {
    if (!(env.DATABASE_URL ?? "").trim()) {
      errors.push("DATABASE_URL is required in production");
    }
    if (!(env.REDIS_URL ?? "").trim()) {
      errors.push("REDIS_URL is required in production");
    }

    // DX VOD — dedicated secrets (no SESSION_SECRET fallback in production).
    for (const key of [
      "VOD_CONTENT_KEY_SECRET",
      "VOD_SESSION_IP_HMAC_SECRET",
    ]) {
      const raw = (env[key] ?? "").trim();
      if (!raw || WEAK_SECRETS.has(raw) || raw.length < 24) {
        errors.push(
          `${key} must be set to a strong unique secret (≥24 chars) in production`,
        );
      }
      if (raw && raw === env.SESSION_SECRET?.trim()) {
        errors.push(`${key} must not equal SESSION_SECRET`);
      }
    }

    const backend = (env.VIDEO_STORAGE_BACKEND ?? "local").trim().toLowerCase();
    if (backend && backend !== "local") {
      errors.push(
        `VIDEO_STORAGE_BACKEND=${backend} is not supported; only local is allowed until MinIO is OWNER-activated`,
      );
    }
    for (const key of [
      "VIDEO_MASTER_ROOT",
      "VIDEO_PACKAGE_ROOT",
      "VIDEO_KEY_ROOT",
    ]) {
      if (!(env[key] ?? "").trim()) {
        errors.push(
          `${key} must be set to a private persistent path in production`,
        );
      }
    }
  }

  if (role === "web" || role === "api") {
    const bff = (env.VOD_BFF_CREDENTIAL_SECRET ?? "").trim();
    if (!bff || WEAK_SECRETS.has(bff) || bff.length < 24) {
      errors.push(
        "VOD_BFF_CREDENTIAL_SECRET must be set (≥24 chars) and distinct from SESSION_SECRET for VOD BFF credential sealing",
      );
    } else if (bff === env.SESSION_SECRET?.trim()) {
      errors.push("VOD_BFF_CREDENTIAL_SECRET must not equal SESSION_SECRET");
    }
  }

  if (role === "api") {
    if (!(env.SMS_IR_API_KEY ?? "").trim()) {
      errors.push("SMS_IR_API_KEY is required in production");
    }
    if (!/^\d+$/.test((env.SMS_IR_OTP_TEMPLATE_ID ?? "").trim())) {
      errors.push("SMS_IR_OTP_TEMPLATE_ID must be a numeric template ID");
    }
  }

  if (errors.length) {
    const block = errors.map((e) => `  - ${e}`).join("\n");
    throw new Error(
      `[zharfa] Refusing to start ${role} in production:\n${block}`,
    );
  }
}
