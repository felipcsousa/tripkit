import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Test artifacts
    "coverage/**",
    // Composite actions vendored under .github/actions/** are CommonJS
    // (forked from upstream) and intentionally don't follow the project's
    // TypeScript import rules. Lint them with their own toolchain if needed.
    ".github/actions/**",
    // Parallel agent worktrees contain their own .next / build outputs
    // and vendored bundles that are not part of this branch's lint surface.
    ".worktrees/**",
  ]),
]);

export default eslintConfig;
