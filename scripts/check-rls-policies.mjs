#!/usr/bin/env node
// RLS policy assertion for the manual lead creation flow.
//
// Verifies that the two migrations in this PR still declare the
// owner-scoped INSERT policies that unblock createManualLeadAction:
//
//   travelers:        "Agency members can insert travelers"
//   trip_submissions: "Agency members can insert submissions"
//
// Runs the same assertions the test suite would, against the live
// database (staging or local). Refuses to run against prod.
//
// Usage:
//   SMOKE_ENV=local node scripts/check-rls-policies.mjs

import { createClient } from "@supabase/supabase-js"

const smokeEnv = process.env.SMOKE_ENV
if (smokeEnv !== "staging" && smokeEnv !== "local") {
  console.error(
    "Refusing to run: set SMOKE_ENV=staging or SMOKE_ENV=local to use this script."
  )
  process.exit(1)
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!supabaseUrl || !supabaseKey) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Set both in env."
  )
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { persistSession: false },
})

const REQUIRED_POLICIES = [
  {
    table: "public.travelers",
    name: "Agency members can insert travelers",
    cmd: "INSERT",
    withCheckIncludes: ["agency_members", "auth.uid"],
  },
  {
    table: "public.trip_submissions",
    name: "Agency members can insert submissions",
    cmd: "INSERT",
    withCheckIncludes: ["trip_groups", "agency_members", "auth.uid"],
  },
]

function formatPolicy(p) {
  const using = p.using_clause ?? ""
  const check = p.with_check ?? ""
  return {
    table: p.tablename,
    name: p.policyname,
    cmd: p.cmd,
    roles: p.roles,
    using: using.replace(/\s+/g, " ").trim(),
    with_check: check.replace(/\s+/g, " ").trim(),
  }
}

async function main() {
  const { data, error } = await supabase
    .from("pg_policies")
    .select("tablename, policyname, cmd, roles, using_clause, with_check")
    .eq("schemaname", "public")
    .in("policyname", REQUIRED_POLICIES.map((p) => p.name))

  if (error) {
    console.error("pg_policies query failed:", error.message)
    process.exit(1)
  }

  let failures = 0

  for (const required of REQUIRED_POLICIES) {
    const match = (data ?? []).find((p) => p.policyname === required.name)
    if (!match) {
      console.error(`✗ MISSING  ${required.table} :: ${required.name}`)
      failures++
      continue
    }

    const issues = []
    if (match.cmd !== required.cmd) {
      issues.push(`cmd=${match.cmd}, expected ${required.cmd}`)
    }
    if (!Array.isArray(match.roles) || !match.roles.includes("authenticated")) {
      issues.push(`roles=${JSON.stringify(match.roles)}, expected to include "authenticated"`)
    }
    const withCheck = (match.with_check ?? "").replace(/\s+/g, " ")
    for (const needle of required.withCheckIncludes) {
      if (!withCheck.includes(needle)) {
        issues.push(`with_check missing "${needle}"`)
      }
    }
    if (issues.length === 0) {
      console.log(`✓ OK       ${required.table} :: ${required.name}`)
    } else {
      console.error(`✗ BROKEN   ${required.table} :: ${required.name}`)
      console.error("           " + issues.join("; "))
      console.error("           with_check =", withCheck)
      console.error("           full       =", JSON.stringify(formatPolicy(match)))
      failures++
    }
  }

  if (failures > 0) {
    console.error(`\n${failures} RLS policy assertion(s) failed.`)
    process.exit(1)
  }
  console.log(`\nAll ${REQUIRED_POLICIES.length} RLS policies verified.`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
