import "server-only"
import { createClient } from "@/integrations/supabase/server"

export async function getCurrentAgencyId(): Promise<string | null> {
  const supabase = await createClient()
  const { data: claims } = await supabase.auth.getClaims()
  if (!claims?.claims) throw new Error("unauthenticated")
  const userId = claims.claims.sub as string
  const { data, error } = await supabase
    .from("agency_members")
    .select("agency_id")
    .eq("user_id", userId)
    .limit(1)
    .single()
  // PGRST116 = .single() returned no rows. This is the only "no agency" case.
  // Any other error (RLS denial, network, API failure, etc.) must propagate
  // so the caller can distinguish it from a legitimate no-membership state.
  if (error && error.code !== "PGRST116") {
    throw error
  }
  return data?.agency_id ?? null
}

export async function getCurrentUserId(): Promise<string> {
  const supabase = await createClient()
  const { data: claims } = await supabase.auth.getClaims()
  if (!claims?.claims) throw new Error("unauthenticated")
  return claims.claims.sub as string
}
