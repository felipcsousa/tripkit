import "server-only"

import { createClient } from "@/integrations/supabase/server"

export type AgencyRoleRow = {
  agency_id: string
  role: "owner" | "admin" | "member"
}

const VALID_ROLES = new Set<AgencyRoleRow["role"]>(["owner", "admin", "member"])

/**
 * Reads the caller's membership row for a given agency. RLS scopes this
 * to agencies the caller is a member of, so an attacker cannot enumerate
 * other agencies by passing random ids. Returns `null` when the caller
 * has no membership in this agency (PGRST116 from .maybeSingle()) or
 * when the membership role is unrecognized (defensive).
 */
export async function selectMembershipForCaller(
  agencyId: string,
  userId: string
): Promise<AgencyRoleRow | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("agency_members")
    .select("agency_id, role")
    .eq("agency_id", agencyId)
    .eq("user_id", userId)
    .maybeSingle()
  if (error) throw error
  if (!data) return null
  if (!VALID_ROLES.has(data.role as AgencyRoleRow["role"])) {
    // Defensive: log + treat as no-access rather than silently defaulting
    // to a wrong privilege level.
    console.error(
      "[selectMembershipForCaller] unknown role in agency_members",
      {
        agencyId,
        userId,
        rawRole: data.role,
      }
    )
    return null
  }
  return data as AgencyRoleRow
}
