import { describe, it, expect } from "vitest"
import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"

const SRC_ROOT = join(process.cwd(), "src")

function walkSrc(dir: string, out: string[]): string[] {
  let entries: ReturnType<typeof readdirSync>
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  } catch {
    return out
  }
  for (const entry of entries) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === ".next") continue
      walkSrc(full, out)
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
      out.push(full)
    }
  }
  return out
}

function hasDomainImport(content: string, domain: string): boolean {
  return (
    new RegExp(`@/domains/${domain}`).test(content) ||
    new RegExp(`from\\s+["']\\.\\./\\.\\./${domain}`).test(content)
  )
}

describe("domain dependency direction — no circular imports", () => {
  it("trips must not import from leads (breaks the DAG)", () => {
    const tripsFiles = walkSrc(join(SRC_ROOT, "domains", "trips"), [])
    const offenders: string[] = []

    for (const file of tripsFiles) {
      if (/\.(test|spec)\./.test(file)) continue
      const content = readFileSync(file, "utf8")
      if (hasDomainImport(content, "leads")) {
        const rel = file.replace(`${process.cwd()}/`, "")
        offenders.push(rel)
      }
    }

    expect(offenders).toEqual([])
  })

  it("dashboard must not be imported by trips or leads (it is a consumer, not a dependency)", () => {
    const checkDirs = ["trips", "leads"]
    const offenders: string[] = []

    for (const dir of checkDirs) {
      const files = walkSrc(join(SRC_ROOT, "domains", dir), [])
      for (const file of files) {
        if (/\.(test|spec)\./.test(file)) continue
        const content = readFileSync(file, "utf8")
        if (hasDomainImport(content, "dashboard")) {
          const rel = file.replace(`${process.cwd()}/`, "")
          offenders.push(rel)
        }
      }
    }

    expect(offenders).toEqual([])
  })
})

