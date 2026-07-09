import { describe, it, expect } from "vitest"
import { readFileSync, readdirSync, type Dirent } from "node:fs"
import { join } from "node:path"

const SRC_ROOT = join(process.cwd(), "src")
const ALLOWED_FILES = new Set<string>([
  "src/lib/feedback.ts",
  // The central <Toaster /> mount owns the sonner <Toaster /> component
  // import. Every toast() call funnels through `lib/feedback.ts`; every
  // <Toaster /> mount funnels through `components/ui/toaster.tsx`. These
  // are the only two legitimate sonner consumers.
  "src/components/ui/toaster.tsx",
])

function walk(dir: string, out: string[]): string[] {
  let entries: Dirent<string>[]
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  } catch {
    return out
  }
  for (const entry of entries) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === ".next") continue
      walk(full, out)
    } else if (
      entry.isFile() &&
      /\.(ts|tsx)$/.test(entry.name) &&
      !entry.name.endsWith(".test.ts") &&
      !entry.name.endsWith(".test.tsx")
    ) {
      out.push(full)
    }
  }
  return out
}

function collectSonnerImports(): Array<{ file: string; match: string }> {
  const allFiles = walk(SRC_ROOT, [])
  const hits: Array<{ file: string; match: string }> = []
  for (const file of allFiles) {
    const rel = file.replace(`${process.cwd()}/`, "")
    if (ALLOWED_FILES.has(rel)) continue
    let content: string
    try {
      content = readFileSync(file, "utf8")
    } catch {
      continue
    }
    const lines = content.split("\n")
    for (const line of lines) {
      const m = line.match(/from\s+["']sonner["']/)
      if (m) {
        hits.push({ file: rel, match: line.trim() })
      }
    }
  }
  return hits
}

describe("feedback source lock", () => {
  it("forbids direct imports from sonner outside the feedback module and toaster mount", () => {
    const hits = collectSonnerImports()
    if (hits.length > 0) {
      const message = hits.map((h) => `  ${h.file}\n    ${h.match}`).join("\n")
      throw new Error(
        `Direct imports from "sonner" are forbidden outside src/lib/feedback.ts and src/components/ui/toaster.tsx.\n` +
          `Use the centralized feedback module (for toast calls) or the central Toaster component (for the <Toaster /> mount) instead. Found:\n${message}`
      )
    }
    expect(hits).toEqual([])
  })
})
