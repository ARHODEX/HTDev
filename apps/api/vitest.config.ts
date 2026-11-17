import path from "node:path";
import swc from "unplugin-swc";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    // Nest DI requires emitDecoratorMetadata; Vite/esbuild does not.
    swc.vite({
      jsc: {
        parser: { syntax: "typescript", decorators: true },
        transform: { legacyDecorator: true, decoratorMetadata: true },
        target: "es2022",
      },
      module: { type: "es6" },
    }),
  ],
  test: {
    environment: "node",
    include: ["src/**/*.spec.ts"],
    // E2E HTTP suite hits Redis/DB; allow longer hooks.
    hookTimeout: 120_000,
    testTimeout: 60_000,
  },
  // Workspace package is CommonJS; Vite 7 rejects a false "import" ESM entry.
  // Alias to built dist so enums resolve under vitest.
  resolve: {
    alias: {
      "@zharfa/database": path.resolve(
        __dirname,
        "../../packages/database/dist/index.js",
      ),
    },
  },
});
