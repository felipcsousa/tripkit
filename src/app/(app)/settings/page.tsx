import { redirect } from "next/navigation"
import { PageHeader } from "@/components/layouts/page-header"
import { AgencyBrandingForm } from "@/components/settings/agency-branding-form"
import { getAgencyBrandingForSettings } from "@/domains/agencies/services/settings"
import {
  getCurrentAgencyId,
  getCurrentUserId,
} from "@/domains/_shared/current-agency"

/**
 * /settings — canonical Agência tab under the shared settings layout.
 *
 * The settings layout (`settings/layout.tsx`) owns the screen H1
 * (`Configurações`), description and `NavTabs`. The section header
 * below is rendered as H2 to keep a single H1 per page; description
 * matches the prior copy so the live wording does not regress.
 */
export default async function SettingsPage() {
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
        as="h2"
        scale="section"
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
