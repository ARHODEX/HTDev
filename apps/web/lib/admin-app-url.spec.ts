import { afterEach, describe, expect, it, vi } from "vitest";
import {
  adminAppAbsoluteUrl,
  adminAppOrigin,
  adminInternalOrigin,
  isAdminUiMountPath,
  isLegacyAdminUiPath,
  toPublicAdminPath,
  toTailAdminPath,
} from "./admin-app-url";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("admin-app-url", () => {
  it("defaults public origin to localhost:3000", () => {
    expect(adminAppOrigin()).toBe("http://localhost:3000");
  });

  it("defaults internal rewrite origin to localhost :3100", () => {
    expect(adminInternalOrigin()).toBe("http://localhost:3100");
  });

  it("prefers NEXT_PUBLIC_SITE_URL for public origin", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://dxcode.example/");
    expect(adminAppOrigin()).toBe("https://dxcode.example");
  });

  it("keeps /admin prefix for public TailAdmin paths", () => {
    expect(toPublicAdminPath("/admin")).toBe("/admin");
    expect(toPublicAdminPath("/admin/courses")).toBe("/admin/courses");
    expect(toPublicAdminPath("/dashboard/admin/orders")).toBe("/admin/orders");
    expect(toTailAdminPath("/admin/courses")).toBe("/admin/courses");
  });

  it("builds same-origin absolute URLs", () => {
    expect(adminAppAbsoluteUrl("/admin")).toBe("http://localhost:3000/admin");
    expect(adminAppAbsoluteUrl("/admin/courses", "?q=1")).toBe(
      "http://localhost:3000/admin/courses?q=1",
    );
  });

  it("detects admin UI mount paths only", () => {
    expect(isLegacyAdminUiPath("/admin")).toBe(true);
    expect(isAdminUiMountPath("/admin/courses")).toBe(true);
    expect(isAdminUiMountPath("/api/admin/courses")).toBe(false);
    expect(isLegacyAdminUiPath("/api/admin/courses")).toBe(false);
    expect(isLegacyAdminUiPath("/courses")).toBe(false);
  });
});
