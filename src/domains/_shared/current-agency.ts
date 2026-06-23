import "server-only"
import { createClient } from "@/integrations/supabase/server"

function isStringClaim(v: unknown): v is string {
  return typeof v === "string" && v.length > 0
}

export class UnauthenticatedError extends Error {
  constructor() {
    super("unauthenticated")
    this.name = "UnauthenticatedError"
  }
}

export class AgencyRoleError extends Error {
  constructor(message = "Sem permissão para realizar esta ação.") {
    super(message)
    this.name = "AgencyRoleError"
  }
}

export interface AgencyContext {
  userId: string
  agencyId: string
  role: "owner" | "admin" | "member"
}

async function readClaimsAndMembership(): Promise<AgencyContext | null> {
  const supabase = await createClient()
  const { data: claimsData } = await supabase.auth.getClaims()
  const sub = claimsData?.claims?.sub
  if (!isStringClaim(sub)) return null
  const userId = sub

  const { data: member, error } = await supabase
    .from("agency_members")
    .select("agency_id, role")
    .eq("user_id", userId)
    .maybeSingle()
  if (error || !member) return null

  const role: AgencyContext["role"] =
    member.role === "owner" || member.role === "admin" || member.role === "member"
      ? member.role
      : "member"

  return { userId, agencyId: member.agency_id, role }
}

/**
 * Returns the agencyId if the current user has ANY membership (owner,
 * admin, or member). Returns `null` for the no-membership case.
 * Throws `UnauthenticatedError` when the session is missing.
 * RLS continues to be the backstop defense.
 */
export async function getCurrentAgencyId(): Promise<string | null> {
  const supabase = await createClient()
  const { data: claimsData } = await supabase.auth.getClaims()
  const sub = claimsData?.claims?.sub
  if (!isStringClaim(sub)) throw new UnauthenticatedError()

  const { data: member, error } = await supabase
    .from("agency_members")
    .select("agency_id")
    .eq("user_id", sub)
    .maybeSingle()
  // PGRST116 is PostgREST's "no rows" code. We use .maybeSingle() so it
  // should not appear, but tolerate it as a "no membership" outcome
  // when callers migrate from the older .single() pattern.
  if (error && error.code !== "PGRST116") throw error
  return member?.agency_id ?? null
}

/**
 * Returns the current user's id. Throws `UnauthenticatedError` if there
 * is no session. Use this only when the caller genuinely requires a
 * user; for agency-scoped checks prefer `requireAgencyContext`.
 */
export async function getCurrentUserId(): Promise<string> {
  const supabase = await createClient()
  const { data: claimsData } = await supabase.auth.getClaims()
  const sub = claimsData?.claims?.sub
  if (!isStringClaim(sub)) throw new UnauthenticatedError()
  return sub
}

/**
 * Returns the full agency context (userId, agencyId, role) for the
 * current session, or throws if the user is unauthenticated or has no
 * agency membership. Throws `AgencyRoleError` when the user is a
 * `member` (not owner/admin) or has no membership row at all.
 *
 * Note: a missing membership row is treated as a role failure (not an
 * auth failure) because the user is authenticated — they're just not
 * authorized for this agency. Use `getCurrentUserId` for the
 * auth-only check.
 */
export async function requireAgencyContext(
  forbiddenMessage?: string
): Promise<AgencyContext> {
  const supabase = await createClient()
  const { data: claimsData } = await supabase.auth.getClaims()
  const sub = claimsData?.claims?.sub
  if (!isStringClaim(sub)) throw new UnauthenticatedError()

  const { data: member, error } = await supabase
    .from("agency_members")
    .select("agency_id, role")
    .eq("user_id", sub)
    .maybeSingle()
  if (error && error.code !== "PGRST116") throw error
  if (!member) throw new AgencyRoleError(forbiddenMessage)

  const role: AgencyContext["role"] =
    member.role === "owner" || member.role === "admin" || member.role === "member"
      ? member.role
      : "member"

  if (role !== "owner" && role !== "admin") {
    throw new AgencyRoleError(forbiddenMessage)
  }
  return { userId: sub, agencyId: member.agency_id, role }
}

/**
 * @deprecated Use `requireAgencyContext` for new code. This shim
 * preserves the previous "admin role only" contract that existing
 * callers depend on.
 */
export async function requireAgencyAdminRole(
  forbiddenMessage?: string
): Promise<string> {
  const ctx = await requireAgencyContext(forbiddenMessage)
  return ctx.agencyId
}
