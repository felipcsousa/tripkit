// @vitest-environment node
//
// Source-code regression lock. The TripKit codebase has exactly one
// typed entry point for reading the public Supabase env
// (`@/lib/env`). Scattered `process.env.NEXT_PUBLIC_SUPABASE_*!`
// reads in source files mask missing configuration (the `!` is a
// TypeScript-only lie — at runtime the value can be `undefined` and
// silently flow into the Supabase client).
//
// If you genuinely need to read a new env var, add it to
// `src/lib/env.ts` first so it is validated at module load.

import { describe, it, expect } from "vitest"
import { readFileSync, readdirSync, statSync } from "node:fs"
import { join, resolve } from "node:path"

const SRC_DIR = resolve(__dirname, "../..")

// Files that are allowed to mention `process.env` for non-public vars
// (e.g. server-only secrets, runtime config). The lock is specifically
// about `process.env.NEXT_PUBLIC_SUPABASE_*` reads outside `env.ts`.
const ENV_HELPER_PATH = resolve(SRC_DIR, "lib/env.ts")

function collectSourceFiles(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (entry === "node_modules" || entry === ".next" || entry === "__tests__") continue
    const s = statSync(full)
    if (s.isDirectory()) {
      out.push(...collectSourceFiles(full))
    } else if (/\.(ts|tsx)$/.test(entry)) {
      out.push(full)
    }
  }
  return out
}

describe("env helper (regression: no scattered process.env.NEXT_PUBLIC_SUPABASE_* reads)", () => {
  it("only src/lib/env.ts may read process.env.NEXT_PUBLIC_SUPABASE_* directly", () => {
    const offenders: string[] = []
    for (const file of collectSourceFiles(SRC_DIR)) {
      if (resolve(file) === ENV_HELPER_PATH) continue
      const source = readFileSync(file, "utf-8")
      // Match any process.env.NEXT_PUBLIC_SUPABASE_<anything> read.
      // We allow mentions in comments (line starts with // or *).
      const lines = source.split("\n")
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim()
        if (line.startsWith("//") || line.startsWith("*") || line.startsWith("/*")) continue
        if (/process\.env\.NEXT_PUBLIC_SUPABASE_/.test(line)) {
          offenders.push(`${file}:${i + 1}: ${line}`)
        }
      }
    }
    expect(offenders).toEqual([])
  })

  it("every Supabase integration file imports the env helper instead of touching process.env directly", () => {
    const integrations = [
      "integrations/supabase/client.ts",
      "integrations/supabase/server.ts",
      "integrations/supabase/middleware.ts",
    ]
    for (const rel of integrations) {
      const source = readFileSync(resolve(SRC_DIR, rel), "utf-8")
      expect(source, `${rel} should import the env helper`).toMatch(/from "@\/lib\/env"/)
    }
  })
})
