import "server-only"
import { createClient } from "@/integrations/supabase/server"

export interface TravelerRow {
  id: string
  agency_id: string
  full_name: string
  email: string
  phone: string
  created_at: string
  updated_at: string
}

export async function selectTravelerById(id: string): Promise<TravelerRow> {
  const supabase = await createClient()
  const { data, error } = await supabase.from("travelers")
    .select("*").eq("id", id).single()
  if (error) throw error
  return data as TravelerRow
}

export async function selectTravelerByEmail(agencyId: string, email: string): Promise<TravelerRow | null> {
  const supabase = await createClient()
  const { data, error } = await supabase.from("travelers")
    .select("*").eq("agency_id", agencyId).eq("email", email).maybeSingle()
  if (error && error.code !== "PGRST116") throw error
  return (data as TravelerRow | null)
}
