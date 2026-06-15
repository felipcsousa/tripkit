// @vitest-environment node
//
// Source-code regression lock. The mock-data module used to ship fake
// metrics, groups, and payments that the dashboard rendered for every
// account (dogfood bug #3). It was deleted in a previous hardening
// pass and replaced with `@/lib/format` for the actual utilities plus
// real Supabase queries in the dashboard. This test prevents the
// file from re-appearing and re-introducing the bug.

import { describe, it, expect } from "vitest"
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs"
import { join, resolve } from "node:path"

const SRC_DIR = resolve(__dirname, "../..")
const MOCK_DATA_PATH = resolve(SRC_DIR, "lib/mock-data.ts")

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

describe("mock-data removal (regression: dogfood bug #3 — dashboard must show real data)", () => {
  it("src/lib/mock-data.ts is gone (was removed during the previous hardening pass)", () => {
    expect(existsSync(MOCK_DATA_PATH)).toBe(false)
  })

  it("no source file imports the deleted @/lib/mock-data module", () => {
    const offenders: string[] = []
    for (const file of collectSourceFiles(SRC_DIR)) {
      const source = readFileSync(file, "utf-8")
      // Match an import or require from the old path. The grep is
      // intentionally narrow so it doesn't false-positive on the
      // explanatory comment in src/lib/format.ts that mentions
      // the migration history.
      if (/(from\s+["']@\/lib\/mock-data["']|require\(['"]~\/lib\/mock-data)/.test(source)) {
        offenders.push(file)
      }
    }
    expect(offenders).toEqual([])
  })

  it("dashboard components import the real formatters from @/lib/format (not from the deleted mock module)", () => {
    const consumers = [
      "components/dashboard/metric-cards.tsx",
      "components/dashboard/payments-table.tsx",
    ]
    for (const rel of consumers) {
      const source = readFileSync(resolve(SRC_DIR, rel), "utf-8")
      // At least one of the real utilities is imported from the
      // canonical location — the lock holds even if a future
      // dashboard component stops using formatCurrency.
      const importsFormatter =
        /from\s+["']@\/lib\/format["']/.test(source) ||
        /from\s+["']@\/domains\/trips["']/.test(source)
      expect(importsFormatter, `${rel} should use @/lib/format or @/domains/trips`).toBe(true)
    }
  })

  it("groups-table delegates formatting to the shared TripSummary primitive (no @/lib/format duplication)", () => {
    const source = readFileSync(resolve(SRC_DIR, "components/dashboard/groups-table.tsx"), "utf-8")
    expect(/from\s+["']@\/components\/trips\/trip-summary["']/.test(source)).toBe(true)
    expect(/from\s+["']@\/lib\/format["']/.test(source)).toBe(false)
  })
})
