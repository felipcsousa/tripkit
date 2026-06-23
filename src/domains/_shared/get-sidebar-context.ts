import "server-only"
import { createClient } from "@/integrations/supabase/server"

export interface SidebarContext {
  userId: string
  userName: string | null
  agencyName: string | null
}

/**
 * Reads the profile + agency membership for the current session.
 *
 * Returns `null` for any of:
 *  - no active session
 *  - profile / membership lookup errored (server-side log)
 *  - the user has no agency membership
 *
 * PostgREST always returns a single object for a many-to-one FK join,
 * so we do NOT need to handle an array shape from `agencies(name)`.
 */
export async function getSidebarContext(): Promise<SidebarContext | null> {
  const supabase = await createClient()
  const { data: claimsData } = await supabase.auth.getClaims()
  const sub = claimsData?.claims?.sub
  if (!isStringClaim(sub)) return null
  const userId = sub

  const [profileResult, membershipResult] = await Promise.all([
    supabase.from("profiles").select("full_name").eq("id", userId).maybeSingle(),
    supabase
      .from("agency_members")
      .select("agencies(name)")
      .eq("user_id", userId)
      .limit(1)
      .maybeSingle(),
  ])

  if (profileResult.error || membershipResult.error) {
    console.error("[getSidebarContext] supabase error", {
      profile: profileResult.error,
      membership: membershipResult.error,
    })
    return null
  }

  const profile = profileResult.data
  const membership = membershipResult.data
  const userName = profile?.full_name ?? null

  const agencies = membership?.agencies
  let agencyName: string | null = null
  if (agencies && typeof agencies === "object" && !Array.isArray(agencies)) {
    const name = (agencies as { name?: unknown }).name
    if (typeof name === "string" && name.length > 0) {
      agencyName = name
    }
  }

  return { userId, userName, agencyName }
}

function isStringClaim(v: unknown): v is string {
  return typeof v === "string" && v.length > 0
}
