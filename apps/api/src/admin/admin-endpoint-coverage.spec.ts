import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { ADMIN_PERMISSION_KEYS } from "../admin-rbac/permission-catalog";

const sourceRoot = path.resolve(__dirname, "..");
const httpMethods = new Set(["Get", "Post", "Patch", "Put", "Delete", "Head", "Options", "All"]);
function files(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? files(path.join(dir, entry.name)) :
      entry.name.endsWith(".controller.ts") ? [path.join(dir, entry.name)] : []);
}
function decorators(node: ts.Node) {
  return (ts.canHaveDecorators(node) ? ts.getDecorators(node) ?? [] : []).flatMap((d) => {
    const call = d.expression;
    if (!ts.isCallExpression(call)) return [];
    return [{ name: call.expression.getText(), args: call.arguments.map((arg) =>
      ts.isStringLiteral(arg) ? arg.text : arg.getText()) }];
  });
}
const routes = files(sourceRoot).flatMap((file) => {
  const source = ts.createSourceFile(file, fs.readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);
  return source.statements.flatMap((statement) => {
    if (!ts.isClassDeclaration(statement)) return [];
    const classDecorators = decorators(statement);
    const controller = classDecorators.find((d) => d.name === "Controller");
    if (!controller) return [];
    return statement.members.flatMap((member) => {
      if (!ts.isMethodDeclaration(member)) return [];
      const methodDecorators = decorators(member);
      const route = methodDecorators.find((d) => httpMethods.has(d.name));
      if (!route) return [];
      const all = [...methodDecorators, ...classDecorators];
      const url = "/" + [controller.args[0], route.args[0]].filter(Boolean).join("/");
      const guarded = all.some((d) => d.name === "UseGuards" && d.args.includes("OwnerGuard"));
      if (!guarded && !url.split("/").includes("admin")) return [];
      return [{ url, method: route.name.toUpperCase(), guarded,
        permissions: all.find((d) => d.name === "RequireAdminPermissions")?.args ?? [],
        member: all.some((d) => d.name === "RequireAdminMember"),
        ownerOnly: all.some((d) => d.name === "AdminOwnerOnly"),
        source: path.relative(sourceRoot, file) + "#" + member.name.getText() }];
    });
  });
});

describe("administrative endpoint authorization coverage", () => {
  it("discovers every administrative Nest route, including mixed controllers", () => {
    expect(routes.length).toBeGreaterThan(120);
    expect(routes.map((r) => r.url)).toEqual(expect.arrayContaining([
      "/commerce/admin/gateways", "/spotplayer/admin/licenses", "/tickets/admin/:id/reply",
      "/admin/video-jobs/:jobId", "/admin/instructor-sessions/:id/review",
    ]));
  });

  it.each(routes)("$method $url is guarded and explicitly classified", (route) => {
    expect(route.guarded, route.source).toBe(true);
    expect(route.permissions.length > 0 || route.member || route.ownerOnly, route.source).toBe(true);
    for (const permission of route.permissions) expect(ADMIN_PERMISSION_KEYS, route.source).toContain(permission);
    if (route.member) expect(["/admin/me/permissions", "/admin/nav-badges"]).toContain(route.url);
  });

  it("preserves independent sensitive operations", () => {
    const expected: Record<string, string[]> = {
      "PATCH /admin/orders/:id": ["orders.update", "orders.refund"],
      "POST /admin/vod-migration/lessons/:lessonId/cutover": ["vod.migration.cutover"],
      "POST /admin/vod-migration/lessons/:lessonId/rollback": ["vod.migration.rollback"],
      "PATCH /admin/vod-migration/video-assets/:assetId/review": ["vod.migration.review"],
      "POST /admin/instructors/withdrawals/:id/approve": ["instructor_withdrawals.manage"],
      "POST /admin/instructors/withdrawals/:id/mark-paid": ["instructor_withdrawals.manage"],
      "POST /admin/orders/:id/retry-license": ["spotplayer.retry"],
      "POST /admin/spotplayer-licenses/:id/reconcile": ["spotplayer.reconcile"],
    };
    for (const [key, permissions] of Object.entries(expected)) {
      expect(routes.find((r) => `${r.method} ${r.url}` === key)?.permissions).toEqual(permissions);
    }
    expect(routes.find((r) => r.url === "/admin/vod-ops/retention/purge")?.ownerOnly).toBe(true);
  });

  it("has no duplicate method/path registrations", () => {
    const keys = routes.map((r) => `${r.method} ${r.url}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
