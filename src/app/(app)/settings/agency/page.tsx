import { redirect } from "next/navigation"
import { PageHeader } from "@/components/layouts/page-header"
import { AgencyBrandingForm } from "@/components/settings/agency-branding-form"
import { getAgencyBrandingForSettings } from "@/domains/agencies/services/settings"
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

  const view = await getAgencyBrandingForSettings(agencyId, userId)
  if (!view) {
    redirect("/login")
  }

  const canEdit = view.role === "owner" || view.role === "admin"

  return (
    <div className="space-y-6 md:space-y-8">
      <PageHeader
        editorial
        title="Como o viajante te vê"
        description="Logo, cor de destaque e mensagens do formulário público de captação."
      />
      <AgencyBrandingForm
        agencyId={view.agencyId}
        agencyName={view.agencyName}
        initialBranding={view.branding}
        canEdit={canEdit}
      />
    </div>
  )
}
