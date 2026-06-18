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

export class AgencyRoleError extends Error {
  constructor(message = "Sem permissão para realizar esta ação.") {
    super(message)
    this.name = "AgencyRoleError"
  }
}

/**
 * Returns the agencyId if the current user is owner or admin of an agency.
 * Throws AgencyRoleError otherwise. Also throws if user is not authenticated
 * or has no agency membership.
 *
 * Callers may pass a custom message to surface a context-specific localized
 * error (e.g., "Sem permissão para editar a identidade visual.") instead of
 * the generic default.
 *
 * Use this as the first call in any server action that mutates
 * agency-scoped data restricted to owner/admin.
 *
 * RLS continues to be the backstop defense.
 */
export async function requireAgencyAdminRole(
  forbiddenMessage?: string
): Promise<string> {
  const userId = await getCurrentUserId()
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("agency_members")
    .select("agency_id, role")
    .eq("user_id", userId)
    .maybeSingle()

  if (error) {
    console.error("[requireAgencyAdminRole] supabase error", error)
    throw new AgencyRoleError(forbiddenMessage)
  }

  if (!data || !["owner", "admin"].includes(data.role)) {
    throw new AgencyRoleError(forbiddenMessage)
  }

  return data.agency_id
}
