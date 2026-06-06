import "server-only"
import { createClient } from "@/integrations/supabase/server"

export async function getCurrentAgencyId(): Promise<string> {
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
  if (error || !data) throw new Error("no_agency_membership")
  return data.agency_id
}

export async function getCurrentUserId(): Promise<string> {
  const supabase = await createClient()
  const { data: claims } = await supabase.auth.getClaims()
  if (!claims?.claims) throw new Error("unauthenticated")
  return claims.claims.sub as string
}
