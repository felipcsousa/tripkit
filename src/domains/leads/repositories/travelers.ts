import "server-only"
import { createClient } from "@/integrations/supabase/server"
import type { Database } from "@/integrations/supabase/types"
import type { TravelerMatchCandidate } from "../schemas/traveler"

export type TravelerRow = Database["public"]["Tables"]["travelers"]["Row"]
export type { TravelerMatchCandidate }

export interface UpsertTravelerInput {
  id?: string
  agency_id: string
  full_name: string
  email: string
  phone: string
}

const POSTGREST_SPECIAL_CHARS = /[\\,]/g
function escapePostgrestValue(value: string): string {
  return value.replace(POSTGREST_SPECIAL_CHARS, (m) => `\\${m}`)
}

export async function findTravelerByEmailOrPhone(
  agencyId: string,
  email: string,
  phone: string
): Promise<TravelerMatchCandidate[]> {
  const supabase = await createClient()
  const safeEmail = escapePostgrestValue(email)
  const safePhone = escapePostgrestValue(phone)
  const { data, error } = await supabase
    .from("travelers")
    .select("id, full_name, email, phone, trip_submissions(count)")
    .eq("agency_id", agencyId)
    .or(`email.eq.${safeEmail},phone.eq.${safePhone}`)
  if (error) throw error
  const emailLower = email.toLowerCase()
  const rows = (data ?? []) as unknown as Array<TravelerRow & { trip_submissions: unknown }>
  return rows.flatMap((row) => {
    const raw = row.trip_submissions as Array<{ count: number }> | { count: number } | null
    const submission_count = Array.isArray(raw)
      ? (raw[0]?.count ?? 0)
      : (raw?.count ?? 0)
    return [{
      id: row.id,
      full_name: row.full_name,
      email: row.email,
      phone: row.phone,
      submission_count,
      matched_by: row.email.toLowerCase() === emailLower ? "email" : "phone",
    } satisfies TravelerMatchCandidate]
  })
}

export async function upsertTraveler(input: UpsertTravelerInput): Promise<TravelerRow> {
  const supabase = await createClient()
  if (input.id) {
    // Sync path: caller has the existing traveler id and explicitly wants
    // to update it.
    const { data: existing, error: lookupErr } = await supabase
      .from("travelers")
      .select("id, agency_id")
      .eq("id", input.id)
      .maybeSingle()
    if (lookupErr) throw lookupErr
    if (!existing) throw new Error("Traveler não encontrado para o id informado.")
    if (existing.agency_id !== input.agency_id) {
      throw new Error("Traveler não pertence à agência.")
    }
    const { data, error } = await supabase
      .from("travelers")
      .update({
        full_name: input.full_name,
        email: input.email,
        phone: input.phone,
      })
      .eq("id", input.id)
      .eq("agency_id", input.agency_id)
      .select()
      .single()
    if (error) throw error
    return data as TravelerRow
  }

  // Insert path: brand-new traveler. Concurrent inserts with the same
  // (agency_id, email) hit the unique constraint and surface to the caller.
  const { data, error } = await supabase
    .from("travelers")
    .insert({
      agency_id: input.agency_id,
      full_name: input.full_name,
      email: input.email,
      phone: input.phone,
    })
    .select()
    .single()
  if (error) throw error
  return data as TravelerRow
}
