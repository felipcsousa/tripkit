import "server-only"

import { redirect } from "next/navigation"
import { PageHeader } from "@/components/layouts/page-header"
import { AgencyBrandingForm } from "@/components/settings/agency-branding-form"
import { publicBrandingSchema } from "@/domains/agencies"
import { createClient } from "@/integrations/supabase/server"
import {
  getCurrentAgencyId,
  getCurrentUserId,
} from "@/domains/_shared/current-agency"

export default async function SettingsAgencyPage() {
  const agencyId = await getCurrentAgencyId()
  const userId = await getCurrentUserId()

  if (!agencyId) {
    redirect("/login")
  }

  const supabase = await createClient()
  const { data: agencyRow } = await supabase
    .from("agencies")
    .select("id, name, slug, public_branding")
    .eq("id", agencyId)
    .maybeSingle()

  if (!agencyRow) {
    redirect("/login")
  }

  const { data: membershipRow } = await supabase
    .from("agency_members")
    .select("role")
    .eq("user_id", userId)
    .eq("agency_id", agencyId)
    .maybeSingle()

  const role = membershipRow?.role ?? "member"
  const canEdit = role === "owner" || role === "admin"

  const parsed = publicBrandingSchema.safeParse(agencyRow.public_branding ?? {})
  if (!parsed.success) {
    console.error(
      "[settings/agency] invalid public_branding for agency",
      agencyId,
      parsed.error.flatten()
    )
  }
  const branding = parsed.success
    ? parsed.data
    : { logo: null, accent: null, copy: null }

  return (
    <div className="space-y-6 md:space-y-8">
      <PageHeader
        title="Personalização da página pública"
        description="Como sua agência aparece para os viajantes no link público de captação."
      />
      <AgencyBrandingForm
        agencyId={agencyRow.id}
        agencyName={agencyRow.name}
        initialBranding={branding}
        canEdit={canEdit}
      />
    </div>
  )
}
