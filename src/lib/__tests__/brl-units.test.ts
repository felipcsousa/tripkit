import { describe, it, expect } from "vitest"
import { readFileSync, readdirSync, type Dirent } from "node:fs"
import { join } from "node:path"

const SRC_ROOT = join(process.cwd(), "src")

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
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
      out.push(full)
    }
  }
  return out
}

interface CentsHit {
  file: string
  line: number
  match: string
}

const ALLOWED_FILES = new Set<string>([
  "src/lib/format.ts",
  "src/lib/brl.ts",
  "src/lib/__tests__/format.test.ts",
  "src/lib/__tests__/brl-units.test.ts",
])

/**
 * Multi-line aware: collapses the file into a single string with `\n`
 * replaced by a space so an `*Cents / 100` split across two lines is
 * still caught.
 */
function collectCentsDividedBy100(): CentsHit[] {
  const allFiles = walk(SRC_ROOT, [])
  const hits: CentsHit[] = []
  const pattern = /[a-zA-Z_$][\w$]*Cents\b[^)\n]*?\/\s*100/i
  for (const file of allFiles) {
    const rel = file.replace(`${process.cwd()}/`, "")
    if (ALLOWED_FILES.has(rel)) continue
    let content: string
    try {
      content = readFileSync(file, "utf8")
    } catch {
      continue
    }
    const flat = content.replace(/\n/g, " ")
    const re = new RegExp(pattern.source, "gi")
    let m: RegExpExecArray | null
    while ((m = re.exec(flat)) !== null) {
      // Map back to a 1-indexed line number for human-friendly output.
      const upto = flat.slice(0, m.index)
      const line = (upto.match(/\n/g) ?? []).length + 1
      hits.push({ file: rel, line, match: m[0].trim() })
    }
  }
  return hits
}

describe("BRL units lock", () => {
  it("forbids inline cents/100 arithmetic outside the canonical helpers", () => {
    const hits = collectCentsDividedBy100()
    if (hits.length > 0) {
      const message = hits
        .map((h) => `  ${h.file}:${h.line}\n    ${h.match}`)
        .join("\n")
      throw new Error(
        `Use formatBRLFromCents() instead of inline *Cents / 100 arithmetic. Found:\n${message}`
      )
    }
    expect(hits).toEqual([])
  })
})
