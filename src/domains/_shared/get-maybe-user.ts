import "server-only"
import { createClient } from "@/integrations/supabase/server"

/**
 * Returns the authenticated user, or `null` if the request is anonymous or
 * Supabase auth throws (network blip, expired session). Centralizes the
 * `getUser().catch(() => null)` pattern that page-level auth gates otherwise
 * re-implement per route.
 */
export type MaybeUser = { id: string; email: string | null } | null

export async function getMaybeUser(): Promise<MaybeUser> {
  const supabase = await createClient()
  const { data } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }))
  const u = data.user
  if (!u) return null
  return { id: u.id, email: u.email ?? null }
}