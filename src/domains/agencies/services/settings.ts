import "server-only"
import { publicBrandingSchema } from "@/domains/agencies"
import {
  selectAgencyBranding,
  type AgencyBrandingRow,
} from "@/domains/agencies/repositories/agencies"
import {
  selectMembershipForCaller,
  type AgencyRoleRow,
} from "@/domains/agencies/repositories/membership"
import { getCurrentUserId } from "@/domains/_shared/current-agency"

export interface AgencyBrandingForSettings {
  agencyId: string
  agencyName: string
  agencySlug: string
  role: AgencyRoleRow["role"]
  branding: ReturnType<typeof publicBrandingSchema.parse>
}

const DEFAULT_BRANDING = {
  logo: null,
  accent: null,
  copy: null,
} as const

/**
 * Builds the settings-page view model for the given agency.
 *
 * The caller must pass the SAME userId that the request session resolves
 * to. `getCurrentUserId()` is the canonical way to obtain it; passing a
 * mismatched userId would let one user read another agency's branding
 * via the membership join, even though RLS still gates the agency row
 * itself. The membership lookup is what actually enforces the boundary.
 */
export async function getAgencyBrandingForSettings(
  agencyId: string,
  userId: string
): Promise<AgencyBrandingForSettings | null> {
  const sessionUserId = await getCurrentUserId()
  if (sessionUserId !== userId) {
    console.error(
      "[getAgencyBrandingForSettings] userId mismatch — possible data-isolation hole",
      { agencyId }
    )
    return null
  }

  const [agencyRow, membership] = await Promise.all([
    selectAgencyBranding(agencyId),
    selectMembershipForCaller(agencyId, userId),
  ])
  if (!agencyRow || !membership) return null

  const parsed = publicBrandingSchema.safeParse(agencyRow.public_branding ?? {})
  if (!parsed.success) {
    console.error(
      "[agencies] invalid public_branding for agency",
      agencyId,
      parsed.error.flatten()
    )
  }
  const branding = parsed.success ? parsed.data : { ...DEFAULT_BRANDING }

  return {
    agencyId: agencyRow.id,
    agencyName: agencyRow.name,
    agencySlug: agencyRow.slug,
    role: membership.role,
    branding,
  }
}
