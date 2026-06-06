import { describe, it, expect } from "vitest"
import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"

const migrationsDir = join(process.cwd(), "supabase/migrations")
const migrationFiles = readdirSync(migrationsDir).filter((f) => f.endsWith(".sql"))

const fixMigration = migrationFiles.find((f) =>
  f.includes("fix_agency_members_rls_recursion")
)
const fixSql = fixMigration
  ? readFileSync(join(migrationsDir, fixMigration), "utf8")
  : ""

describe("agency_members RLS recursion fix", () => {
  it("ships a migration file named fix_agency_members_rls_recursion", () => {
    expect(fixMigration).toBeDefined()
    expect(fixSql.length).toBeGreaterThan(0)
  })

  it("declares a get_my_agency_ids() helper as SECURITY DEFINER", () => {
    expect(fixSql).toMatch(
      /create\s+(or\s+replace\s+)?function\s+public\.get_my_agency_ids/i
    )
    expect(fixSql).toMatch(/security\s+definer/i)
  })

  it("recreates the recursive policies to use the helper", () => {
    expect(fixSql).toMatch(/create\s+policy/i)
    const policies = fixSql.split(/create\s+policy/i).slice(1)
    expect(policies.length).toBeGreaterThan(0)
    for (const policy of policies) {
      expect(policy).toMatch(/get_my_agency_ids/i)
      expect(policy).not.toMatch(/from\s+public\.agency_members/i)
    }
  })

  it("grants execute on the helper to the authenticated role", () => {
    expect(fixSql).toMatch(
      /grant\s+execute\s+on\s+function\s+public\.get_my_agency_ids[^\n]*to\s+authenticated/i
    )
  })
})
