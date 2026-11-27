import { defineConfig } from "vitest/config";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const adminRequire = createRequire(
  new URL("../admin/package.json", import.meta.url),
);

const adminSrc = fileURLToPath(
  new URL("../admin/src/", import.meta.url),
);

export default defineConfig({
  resolve: {
    alias: [
      {
        find: /^@\//,
        replacement: adminSrc,
      },
      {
        find: /^next\/headers$/,
        replacement: adminRequire.resolve("next/headers"),
      },
      {
        find: /^next\/server$/,
        replacement: adminRequire.resolve("next/server"),
      },
    ],
  },

  test: {
    environment: "node",
    include: [
      "lib/admin-logout.security.spec.ts",
    ],
    maxWorkers: 1,
    server: {
      deps: {
        inline: [/next/],
      },
    },
  },
});
