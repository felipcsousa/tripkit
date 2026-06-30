import { describe, it, expect } from "vitest"
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs"
import { resolve, join } from "node:path"
import nextConfig from "../../../next.config"

const SCAN_ROOTS = [resolve(process.cwd(), "src"), resolve(process.cwd(), "app")]

/**
 * Walks the production source roots (`src/` and `app/`) collecting source
 * files while skipping tests. The `next/image` guard below scans these to
 * keep the "no image consumers" assumption that makes `unoptimized: true`
 * safe — enforced, not just asserted.
 *
 * Scope: `.ts`/`.tsx` today, plus `.js`/`.mjs`/`.cjs` for future-proofing
 * (the codebase is currently TS-only, but the guard should not stay blind to
 * a JS file slipping in). `__tests__/` dirs and `*.test.*` files are excluded
 * — tests may legitimately mock `next/image`.
 */
function listProdSourceFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry === "__tests__") continue
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) {
      listProdSourceFiles(full, acc)
    } else if (
      /\.(ts|tsx|js|mjs|cjs)$/.test(entry) &&
      !entry.includes(".test.")
    ) {
      acc.push(full)
    }
  }
  return acc
}

function listAllProdSourceFiles(): string[] {
  // Fail loud if a configured source root is missing — otherwise the
  // no-next/image guard would silently no-op (scan nothing) and pass, which
  // is worse than having no guard at all.
  const missing = SCAN_ROOTS.filter((root) => !existsSync(root))
  if (missing.length > 0) {
    throw new Error(
      "perf-config guard: expected source root(s) missing (" +
        missing.map((m) => `"${m.slice(process.cwd().length + 1)}"`).join(", ") +
        "). Update SCAN_ROOTS to the real roots instead of scanning nothing.",
    )
  }
  return SCAN_ROOTS.flatMap((root) =>
    statSync(root).isDirectory() ? listProdSourceFiles(root) : [],
  )
}

// Matches static (`from "next/image"`), CommonJS (`require("next/image")`),
// and dynamic (`import("next/image")`) consumers of next/image.
const NEXT_IMAGE_IMPORT =
  /\bfrom\s+['"]next\/image['"]|require\(\s*['"]next\/image['"]\s*\)|import\s*\(\s*['"]next\/image['"]\s*\)/

/**
 * Pins the Stage A performance commitments for Guara Cloud so a future
 * change cannot silently regress the RAM/CPU tuning. The flags guarded
 * here are easy to lose without anyone noticing. Rationale lives in
 * docs/plans/2026-06-30-guara-cloud-perf-stage-a-design.md.
 */
describe("Guara Cloud perf config (Stage A)", () => {
  it("caps the V8 heap via NODE_OPTIONS in the start script", () => {
    const pkg = JSON.parse(
      readFileSync(resolve(process.cwd(), "package.json"), "utf8"),
    ) as { scripts: { start?: string } }
    const start = pkg.scripts.start ?? ""
    expect(start).toContain("next start")
    const m = start.match(/--max-old-space-size=(\d+)/)
    expect(m, "start script must set --max-old-space-size").not.toBeNull()
    const mb = Number(m![1])
    // Real cap, not a typo: a containerized Next.js server needs a heap in
    // the hundreds of MB; cap the assertion to a sane tunable range so a
    // bogus value (e.g. 8) is caught while plan-size tuning (256–2048) passes.
    expect(mb).toBeGreaterThanOrEqual(256)
    expect(mb).toBeLessThanOrEqual(2048)
  })

  it("disables image optimization so sharp is never loaded", () => {
    expect(nextConfig.images?.unoptimized).toBe(true)
  })

  it("disables the X-Powered-By header", () => {
    expect(nextConfig.poweredByHeader).toBe(false)
  })

  it("uses no next/image, so unoptimized drops nothing of value", () => {
    const offenders = listAllProdSourceFiles()
      .map((f) => ({ f, src: readFileSync(f, "utf8") }))
      .filter(({ src }) => NEXT_IMAGE_IMPORT.test(src))
      .map(({ f }) => f.slice(process.cwd().length + 1))
    expect(
      offenders,
      "next/image was re-introduced; with images.unoptimized=true its " +
        "AVIF/WebP conversion and responsive sizing would be silently " +
        "disabled. Either remove the next/image usage or revisit the flag.",
    ).toEqual([])
  })
})
