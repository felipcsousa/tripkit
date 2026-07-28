#!/usr/bin/env node
/**
 * Executable PostgREST/RLS proof for security-hardening P0.
 *
 * No local Docker in this environment — run against staging only.
 * Migrations ship straight to prod after review; this script is the
 * post-deploy / pre-prod gate on staging.
 *
 * Cases:
 *   C1 — authenticated cannot INSERT agency_members for another agency
 *   C2 — anon submit_public_interest does not overwrite existing traveler PII
 *   C3 — authenticated cannot INSERT payment_plans for foreign submission
 *   H3 — authenticated direct UPDATE of trip_submissions.status is denied
 *   H4 — authenticated cannot INSERT agencies directly
 *
 * Usage:
 *   SMOKE_ENV=staging \
 *   NEXT_PUBLIC_SUPABASE_URL=... \
 *   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=... \
 *   SUPABASE_SERVICE_ROLE_KEY=... \
 *   node scripts/smoke-security-hardening.mjs
 */

import { createClient } from "@supabase/supabase-js"
import { randomUUID } from "node:crypto"

const smokeEnv = process.env.SMOKE_ENV
// No Docker locally — refuse anything that is not an explicit non-prod target.
if (smokeEnv !== "staging" && smokeEnv !== "local") {
  console.error(
    "Refusing to run: set SMOKE_ENV=staging (preferred) or SMOKE_ENV=local.",
  )
  process.exit(1)
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const publishable =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!url || !publishable || !serviceKey) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL, publishable/anon key, or SUPABASE_SERVICE_ROLE_KEY.",
  )
  process.exit(1)
}

if (/prod/i.test(url) && smokeEnv !== "staging") {
  console.error("Refusing URL that looks like production without SMOKE_ENV=staging review.")
  process.exit(1)
}

const admin = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})

function userClient(accessToken) {
  return createClient(url, publishable, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  })
}

function anonClient() {
  return createClient(url, publishable, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

let failures = 0
function pass(label) {
  console.log(`✓ ${label}`)
}
function fail(label, detail) {
  failures++
  console.error(`✗ ${label}`)
  if (detail) console.error(`  ${detail}`)
}

async function createAuthedUser(label) {
  const email = `sec-hard-${label}-${randomUUID().slice(0, 8)}@example.com`
  const password = `Pw-${randomUUID()}!aA1`
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  })
  if (error || !data.user) {
    throw new Error(`createUser(${label}): ${error?.message ?? "no user"}`)
  }
  const { data: session, error: signErr } = await admin.auth.signInWithPassword({
    email,
    password,
  })
  if (signErr || !session.session?.access_token) {
    throw new Error(`signIn(${label}): ${signErr?.message ?? "no session"}`)
  }
  return {
    id: data.user.id,
    email,
    token: session.session.access_token,
    client: userClient(session.session.access_token),
  }
}

async function bootstrapAgency(user, name) {
  const slug = `sec-${name.toLowerCase().replace(/\s+/g, "-")}-${randomUUID().slice(0, 8)}`
  const { data: agencyId, error } = await user.client.rpc("create_agency_for_user", {
    p_agency_name: name,
    p_agency_slug: slug,
    p_full_name: `Owner ${name}`,
  })
  if (error || !agencyId) {
    throw new Error(`create_agency_for_user(${name}): ${error?.message ?? "no id"}`)
  }
  return { id: agencyId, slug }
}

async function seedPublicTrip(agencyId) {
  const tripSlug = `trip-${randomUUID().slice(0, 8)}`
  const { data: trip, error } = await admin
    .from("trip_groups")
    .insert({
      agency_id: agencyId,
      name: "Security Smoke Trip",
      destination: "Nowhere",
      departure_date: "2030-01-01",
      return_date: "2030-01-10",
      total_spots: 10,
      price_per_person_cents: 10000,
      currency: "BRL",
      status: "capturing",
      slug: tripSlug,
    })
    .select("id, slug")
    .single()
  if (error || !trip) throw new Error(`seed trip: ${error?.message ?? "no trip"}`)
  return trip
}

async function seedTraveler(agencyId, email) {
  const { data, error } = await admin
    .from("travelers")
    .insert({
      agency_id: agencyId,
      full_name: "Original Name",
      email,
      phone: "11999990000",
    })
    .select("id, full_name, phone, email")
    .single()
  if (error || !data) throw new Error(`seed traveler: ${error?.message ?? "no traveler"}`)
  return data
}

async function seedSubmission(tripId, travelerId) {
  const { data, error } = await admin
    .from("trip_submissions")
    .insert({
      trip_group_id: tripId,
      traveler_id: travelerId,
      party_size: 1,
      status: "new",
      custom_field_values: {},
    })
    .select("id, status")
    .single()
  if (error || !data) throw new Error(`seed submission: ${error?.message ?? "no submission"}`)
  return data
}

async function main() {
  console.log(`== security-hardening smoke (env=${smokeEnv}) ==\n`)

  const attacker = await createAuthedUser("attacker")
  const victimOwner = await createAuthedUser("victim")
  const victimAgency = await bootstrapAgency(victimOwner, "Victim Agency")
  const attackerAgency = await bootstrapAgency(attacker, "Attacker Agency")
  const trip = await seedPublicTrip(victimAgency.id)
  const existingEmail = `existing-${randomUUID().slice(0, 8)}@example.com`
  const traveler = await seedTraveler(victimAgency.id, existingEmail)
  const submission = await seedSubmission(trip.id, traveler.id)

  // C1
  {
    const { error } = await attacker.client.from("agency_members").insert({
      agency_id: victimAgency.id,
      user_id: attacker.id,
      role: "owner",
    })
    if (error) pass("C1 deny agency_members self-insert into foreign agency")
    else fail("C1 deny agency_members self-insert", "insert succeeded")
  }

  // H4
  {
    const { error } = await attacker.client.from("agencies").insert({
      name: "Orphan",
      slug: `orphan-${randomUUID().slice(0, 8)}`,
    })
    if (error) pass("H4 deny direct agencies INSERT")
    else fail("H4 deny direct agencies INSERT", "insert succeeded")
  }

  // C2
  {
    const { error: rpcErr } = await anonClient().rpc("submit_public_interest", {
      p_agency_slug: victimAgency.slug,
      p_trip_slug: trip.slug,
      p_payload: {
        fixed: {
          full_name: "Hijacked Name",
          email: existingEmail,
          phone: "11888887777",
          notes: "smoke",
        },
        custom: {},
      },
    })
    if (rpcErr) console.log("  (rpc note)", rpcErr.message)
    const { data: after, error: readErr } = await admin
      .from("travelers")
      .select("full_name, phone")
      .eq("id", traveler.id)
      .single()
    if (readErr) fail("C2 read traveler after RPC", readErr.message)
    else if (after.full_name === "Original Name" && after.phone === "11999990000") {
      pass("C2 existing traveler full_name/phone unchanged after public RPC")
    } else {
      fail("C2 traveler PII unchanged", JSON.stringify(after))
    }
  }

  // C3
  {
    const { error } = await attacker.client.from("payment_plans").insert({
      submission_id: submission.id,
      agency_id: attackerAgency.id,
      trip_group_id: trip.id,
      traveler_id: traveler.id,
      total_cents: 1000,
      currency: "BRL",
      deposit_cents: 0,
      installment_count: 1,
      first_due_date: "2030-02-01",
      payment_method: "pix",
      created_by: attacker.id,
    })
    if (error) pass("C3 deny payment_plans INSERT with foreign submission_id")
    else fail("C3 deny payment_plans INSERT with foreign submission_id", "insert succeeded")
  }

  // H3 — column privilege: status update must fail for authenticated
  {
    const { error } = await victimOwner.client
      .from("trip_submissions")
      .update({ status: "won" })
      .eq("id", submission.id)
    const { data: row } = await admin
      .from("trip_submissions")
      .select("status")
      .eq("id", submission.id)
      .single()
    if (error && row?.status === "new") {
      pass("H3 deny direct trip_submissions.status UPDATE (column privilege)")
    } else if (!error && row?.status === "won") {
      fail("H3 deny direct status UPDATE", "status changed to won")
    } else if (row?.status === "new") {
      // Some PostgREST setups return 200 with 0 rows when privilege blocks a col
      pass("H3 status remains new after authenticated UPDATE attempt")
    } else {
      fail(
        "H3 deny direct status UPDATE",
        `error=${error?.message ?? "none"} status=${row?.status}`,
      )
    }

    // Sanity: non-status column still updatable
    const { error: okErr } = await victimOwner.client
      .from("trip_submissions")
      .update({ notes: "allowed-patch" })
      .eq("id", submission.id)
    if (!okErr) pass("H3 still allows authenticated UPDATE of notes")
    else fail("H3 notes UPDATE should work", okErr.message)
  }

  // Cleanup
  await admin.from("payment_plans").delete().eq("submission_id", submission.id)
  await admin.from("trip_submissions").delete().eq("id", submission.id)
  await admin.from("travelers").delete().eq("agency_id", victimAgency.id)
  await admin.from("trip_groups").delete().eq("id", trip.id)
  await admin.from("agency_members").delete().eq("agency_id", victimAgency.id)
  await admin.from("agency_members").delete().eq("agency_id", attackerAgency.id)
  await admin.from("profiles").delete().eq("id", attacker.id)
  await admin.from("profiles").delete().eq("id", victimOwner.id)
  await admin.from("agencies").delete().eq("id", victimAgency.id)
  await admin.from("agencies").delete().eq("id", attackerAgency.id)
  await admin.auth.admin.deleteUser(attacker.id)
  await admin.auth.admin.deleteUser(victimOwner.id)

  if (failures > 0) {
    console.error(`\n${failures} assertion(s) failed.`)
    process.exit(1)
  }
  console.log("\nAll security-hardening PostgREST assertions passed.")
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
