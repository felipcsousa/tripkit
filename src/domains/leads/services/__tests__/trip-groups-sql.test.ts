import { describe, it, expect } from "vitest"
import { readFileSync } from "node:fs"
import { readdirSync } from "node:fs"
import { join } from "node:path"

const migrationsDir = join(process.cwd(), "supabase/migrations")
const migrationFiles = readdirSync(migrationsDir).filter((f) => f.endsWith(".sql"))

// Concat all migration SQL so the safety tests cover the full surface (the
// original migration plus any hardening follow-ups).
const allSql = migrationFiles
  .map((f) => readFileSync(join(migrationsDir, f), "utf8"))
  .join("\n")

describe("trip group migration safety", () => {
  it("allows authenticated agency members to insert status history rows", () => {
    expect(allSql).toMatch(/for insert to authenticated/i)
    expect(allSql).toMatch(/submission_status_history[\s\S]*with check[\s\S]*agency_members/i)
    expect(allSql).toMatch(/changed_by_user_id\s*=\s*auth\.uid\(\)/i)
  })

  it("rejects public submissions after the interest deadline inside the RPC", () => {
    expect(allSql).toMatch(/interest_deadline/i)
    expect(allSql).toMatch(/interest_deadline[\s\S]*current_date|current_date[\s\S]*interest_deadline/i)
  })

  it("rejects public submissions missing required custom fields inside the RPC", () => {
    expect(allSql).toMatch(/required_field_missing/i)
    expect(allSql).toMatch(/form_fields[\s\S]*is_required[\s\S]*jsonb_array_length/i)
  })

  it("lets anonymous visitors read closed trips so the closed message can render", () => {
    expect(allSql).toMatch(/status in \([^)]*'closed'/i)
  })
})
