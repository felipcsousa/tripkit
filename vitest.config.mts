import { defineConfig } from "vitest/config"
import { fileURLToPath } from "node:url"
import { dirname, resolve } from "node:path"

const root = dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  resolve: {
    alias: {
      "@": resolve(root, "./src"),
      // The `server-only` package throws at build time when bundled
      // into client code. In tests (run in Node, not in Next's edge
      // runtime) it would also fail to resolve. Stub it to a no-op so
      // every `import "server-only"` line in repositories / services
      // resolves cleanly.
      "server-only": resolve(root, "vitest.setup.ts"),
    },
  },
  test: {
    environment: "node",
    globals: false,
    include: [
      "src/**/__tests__/**/*.test.{ts,tsx}",
      "src/**/*.test.{ts,tsx}",
    ],
    exclude: ["node_modules", ".next", "dist"],
    setupFiles: ["./vitest.setup.ts"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        "src/components/ui/**",
        "src/**/*.test.{ts,tsx}",
        "src/**/__tests__/**",
        "src/**/index.ts",
        "next.config.*",
        "vitest.config.*",
        "vitest.setup.*",
      ],
      thresholds: {
        lines: 75,
        statements: 75,
        functions: 75,
        branches: 70,
      },
    },
  },
})
