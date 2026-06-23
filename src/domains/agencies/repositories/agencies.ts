import "server-only"

import { createClient } from "@/integrations/supabase/server"
import type { PublicBranding } from "../schemas/branding"

export type AgencyBrandingRow = {
  id: string
  name: string
  slug: string
  public_branding: PublicBranding | Record<string, never>
}

export async function selectAgencyBranding(
  agencyId: string
): Promise<AgencyBrandingRow | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("agencies")
    .select("id, name, slug, public_branding")
    .eq("id", agencyId)
    .maybeSingle()

  if (error) {
    throw error
  }

  return data
}

export async function updateAgencyPublicBranding(
  agencyId: string,
  branding: PublicBranding
): Promise<void> {
  const supabase = await createClient()
  const { error } = await supabase
    .from("agencies")
    .update({ public_branding: branding })
    .eq("id", agencyId)

  if (error) {
    throw error
  }
}
