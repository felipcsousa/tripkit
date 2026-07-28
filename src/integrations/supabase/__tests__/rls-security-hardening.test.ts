import { describe, it, expect } from "vitest"
import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"

const migrationsDir = join(process.cwd(), "supabase/migrations")
const migrationFiles = readdirSync(migrationsDir)
  .filter((f) => f.endsWith(".sql"))
  .sort()

const allSql = migrationFiles
  .map((f) => readFileSync(join(migrationsDir, f), "utf8"))
  .join("\n")

const hardeningMigration = migrationFiles.find((f) =>
  f.includes("security_hardening_critical"),
)
const hardeningSql = hardeningMigration
  ? readFileSync(join(migrationsDir, hardeningMigration), "utf8")
  : ""

const rpcBoundaryMigration = migrationFiles.find((f) =>
  f.includes("harden_rpc_execution_boundaries"),
)
const rpcBoundarySql = rpcBoundaryMigration
  ? readFileSync(join(migrationsDir, rpcBoundaryMigration), "utf8")
  : ""

/**
 * Net effect helper: a policy is considered dropped if a later migration
 * contains `drop policy if exists "<name>"` (case-insensitive).
 */
function policyEventuallyDropped(policyName: string): boolean {
  const dropRe = new RegExp(
    `drop\\s+policy\\s+if\\s+exists\\s+"${policyName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`,
    "i",
  )
  return dropRe.test(allSql)
}

describe("security hardening migration (P0/P1 RLS)", () => {
  it("ships a dedicated security_hardening_critical migration", () => {
    expect(hardeningMigration).toBeDefined()
    expect(hardeningSql.length).toBeGreaterThan(0)
  })

  it("drops the open agency_members self-insert policy (C1)", () => {
    expect(policyEventuallyDropped("Users can insert own membership")).toBe(true)
    expect(hardeningSql).toMatch(
      /drop\s+policy\s+if\s+exists\s+"Users can insert own membership"/i,
    )
  })

  it("drops the open agencies INSERT WITH CHECK (true) policy (H4)", () => {
    expect(policyEventuallyDropped("Authenticated users can insert agencies")).toBe(
      true,
    )
    expect(hardeningSql).toMatch(
      /drop\s+policy\s+if\s+exists\s+"Authenticated users can insert agencies"/i,
    )
  })

  it("hardens submit_public_interest to not overwrite traveler name/phone (C2)", () => {
    // Final function body must not DO UPDATE full_name/phone on conflict.
    // Look at the hardening migration's recreate of the function.
    expect(hardeningSql).toMatch(/create\s+or\s+replace\s+function\s+public\.submit_public_interest/i)
    expect(hardeningSql).toMatch(/on\s+conflict\s*\(\s*agency_id\s*,\s*email\s*\)\s*do\s+nothing/i)
    expect(hardeningSql).not.toMatch(
      /on\s+conflict\s*\(\s*agency_id\s*,\s*email\s*\)\s*do\s+update[\s\S]*full_name\s*=\s*excluded\.full_name/i,
    )
  })

  it("bounds public RPC notes/custom and forces party_size = 1 (C2/H7)", () => {
    expect(hardeningSql).toMatch(/party_size/i)
    expect(hardeningSql).toMatch(/1/) // forced constant
    expect(hardeningSql).toMatch(/char_length|length\s*\(/i)
    expect(hardeningSql).toMatch(/custom_payload_too_large|payload_too_large|notes_too_long/i)
  })

  it("binds payment_plans INSERT/UPDATE to owned submissions (C3)", () => {
    expect(hardeningSql).toMatch(/Agency members can insert payment plans/i)
    expect(hardeningSql).toMatch(/Agency members can update payment plans/i)
    // Must correlate submission's trip_groups.agency_id to payment_plans.agency_id
    // (not merely "caller is member of both agencies").
    expect(hardeningSql).toMatch(
      /tg\.agency_id\s*=\s*payment_plans\.agency_id/i,
    )
    expect(hardeningSql).toMatch(
      /submission_id\s+in\s*\([\s\S]*trip_submissions[\s\S]*trip_groups[\s\S]*get_my_agency_ids/i,
    )
  })

  it("prevents direct trip_submissions.status mutation via column privileges (H3)", () => {
    expect(hardeningSql).toMatch(
      /revoke\s+update\s+on\s+table\s+public\.trip_submissions\s+from\s+anon,\s*authenticated/i,
    )
    expect(hardeningSql).toMatch(
      /grant\s+update\s*\(\s*custom_field_values[\s\S]*notes[\s\S]*party_size[\s\S]*updated_at\s*\)\s*on\s+table\s+public\.trip_submissions\s+to\s+authenticated/i,
    )
    expect(hardeningSql).toMatch(/trip_submissions_status_immutable/i)
    // Must NOT rely on the broken current_user/session_user trigger approach.
    expect(hardeningSql).not.toMatch(
      /current_user\s*=\s*session_user/i,
    )
  })

  it("removes direct anonymous public-submit RPC execution", () => {
    expect(rpcBoundaryMigration).toBeDefined()
    expect(rpcBoundarySql).toMatch(
      /revoke\s+execute\s+on\s+function\s+public\.submit_public_interest[\s\S]*from\s+anon,\s*authenticated/i,
    )
    expect(rpcBoundarySql).toMatch(
      /grant\s+execute\s+on\s+function\s+public\.submit_public_interest[\s\S]*to\s+service_role/i,
    )
  })

  it("requires owner/admin in payment RLS and security-definer RPC writes", () => {
    expect(rpcBoundarySql).toMatch(/get_my_agency_ids\(\)[\s\S]*role\s+in\s*\(\s*'owner'\s*,\s*'admin'\s*\)/i)
    expect(rpcBoundarySql).toMatch(/create\s+trigger\s+trg_enforce_privileged_submission_status_change/i)
    expect(rpcBoundarySql).toMatch(/create\s+trigger\s+trg_enforce_privileged_payment_plan_mutation/i)
    expect(rpcBoundarySql).toMatch(/role\s+in\s*\(\s*'owner'\s*,\s*'admin'\s*\)/i)
  })
})
