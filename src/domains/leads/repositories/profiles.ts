import "server-only"
import { createClient } from "@/integrations/supabase/server"

/**
 * Resolves a `{ userId -> full_name }` map for the given ids. Used by
 * the submission detail API route to render note authors and status
 * transition actors without leaking `profiles` queries into the route
 * handler. Caller treats a missing id as null (renders "—"), so ids the
 * lookup didn't find are omitted from the map instead of carrying nulls.
 */
export async function selectUserNamesByIds(
  userIds: string[],
): Promise<Record<string, string>> {
  if (userIds.length === 0) return {}
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name")
    .in("id", userIds)
  if (error) {
    console.error("[profiles] selectUserNamesByIds lookup failed", error)
    return {}
  }
  const rows = (data ?? []) as Array<{ id: string; full_name: string }>
  const out: Record<string, string> = {}
  for (const row of rows) {
    if (row.full_name) out[row.id] = row.full_name
  }
  return out
}
