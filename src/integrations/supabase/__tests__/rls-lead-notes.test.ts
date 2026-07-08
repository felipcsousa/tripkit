import { describe, it, expect } from "vitest"
import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"

const migrationsDir = join(process.cwd(), "supabase/migrations")
const migrationFiles = readdirSync(migrationsDir).filter((f) => f.endsWith(".sql"))

const leadNotesMigration = migrationFiles.find((f) => f.includes("create_lead_notes"))
const sql = leadNotesMigration
  ? readFileSync(join(migrationsDir, leadNotesMigration), "utf8")
  : ""

const policyBlocks = sql.split(/create\s+policy/i).slice(1)
const agencyMembershipSubquery =
  /agency_id\s+in\s+\(\s*select\s+agency_id\s+from\s+public\.agency_members\s+where\s+user_id\s*=\s*auth\.uid\(\)\s*\)/i

describe("lead_notes RLS regression", () => {
  it("ships a migration file named create_lead_notes", () => {
    expect(leadNotesMigration).toBeDefined()
    expect(sql.length).toBeGreaterThan(0)
  })

  it("creates the lead_notes table with the expected columns", () => {
    expect(sql).toMatch(/create\s+table.*public\.lead_notes/i)
    expect(sql).toMatch(
      /submission_id\s+uuid.*references.*public\.trip_submissions/i
    )
    expect(sql).toMatch(
      /author_user_id\s+uuid.*references.*public\.profiles/i
    )
    expect(sql).toMatch(
      /body\s+text.*check.*char_length.*between\s+1\s+and\s+2000/i
    )
  })

  it("enables row level security on lead_notes", () => {
    expect(sql).toMatch(
      /alter\s+table\s+public\.lead_notes\s+enable\s+row\s+level\s+security/i
    )
  })

  it("creates a SELECT policy scoped to agency members", () => {
    const selectBlock = policyBlocks.find((p) => /for\s+select/i.test(p))
    expect(selectBlock).toBeDefined()
    expect(selectBlock).toMatch(/for\s+select\s+to\s+authenticated/i)
    expect(selectBlock).toMatch(/\busing\s*\(/i)
    expect(selectBlock).toMatch(/auth\.uid\(\)/i)
    expect(selectBlock).toMatch(/public\.trip_submissions/i)
    expect(selectBlock).toMatch(/public\.trip_groups/i)
    expect(selectBlock).toMatch(/public\.agency_members/i)
  })

  it("creates an INSERT policy scoped to agency members", () => {
    const insertBlock = policyBlocks.find((p) => /for\s+insert/i.test(p))
    expect(insertBlock).toBeDefined()
    expect(insertBlock).toMatch(/for\s+insert\s+to\s+authenticated/i)
    expect(insertBlock).toMatch(/with\s+check\s*\(/i)
    expect(insertBlock).toMatch(/auth\.uid\(\)/i)
    expect(insertBlock).toMatch(/public\.trip_submissions/i)
    expect(insertBlock).toMatch(/public\.trip_groups/i)
    expect(insertBlock).toMatch(/public\.agency_members/i)
  })

  it("creates an UPDATE policy scoped to agency members", () => {
    const updateBlock = policyBlocks.find((p) => /for\s+update/i.test(p))
    expect(updateBlock).toBeDefined()
    expect(updateBlock).toMatch(/for\s+update\s+to\s+authenticated/i)
    expect(updateBlock).toMatch(/\busing\s*\(/i)
    expect(updateBlock).toMatch(/auth\.uid\(\)/i)
    expect(updateBlock).toMatch(/public\.trip_submissions/i)
    expect(updateBlock).toMatch(/public\.trip_groups/i)
    expect(updateBlock).toMatch(/public\.agency_members/i)
  })

  it("creates a DELETE policy scoped to agency members", () => {
    const deleteBlock = policyBlocks.find((p) => /for\s+delete/i.test(p))
    expect(deleteBlock).toBeDefined()
    expect(deleteBlock).toMatch(/for\s+delete\s+to\s+authenticated/i)
    expect(deleteBlock).toMatch(/\busing\s*\(/i)
    expect(deleteBlock).toMatch(/auth\.uid\(\)/i)
    expect(deleteBlock).toMatch(/public\.trip_submissions/i)
    expect(deleteBlock).toMatch(/public\.trip_groups/i)
    expect(deleteBlock).toMatch(/public\.agency_members/i)
  })

  it("all four policies scope through the same agency-membership subquery", () => {
    expect(policyBlocks.length).toBeGreaterThanOrEqual(4)
    const crudBlocks = policyBlocks.filter((p) =>
      /for\s+(select|insert|update|delete)/i.test(p)
    )
    expect(crudBlocks.length).toBe(4)
    for (const block of crudBlocks) {
      expect(block).toMatch(agencyMembershipSubquery)
    }
  })

  it("creates an index on (submission_id, created_at desc)", () => {
    expect(sql).toMatch(
      /create\s+index[\s\S]*idx_lead_notes_submission[\s\S]*on\s+public\.lead_notes/i
    )
    expect(sql).toMatch(/submission_id.*created_at\s+desc/i)
  })

  it("creates an updated_at trigger via public.set_updated_at", () => {
    expect(sql).toMatch(
      /create\s+trigger.*trg_lead_notes_updated_at/i
    )
    expect(sql).toMatch(/before\s+update/i)
    expect(sql).toMatch(/public\.set_updated_at/i)
  })
})
