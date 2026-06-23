"use server"

import "server-only"

import { publicBrandingSchema, type PublicBranding } from "./schemas/branding"
import { applyAccentContrast } from "./services/agencies"
import {
  deleteAgencyLogo,
  uploadAgencyLogo,
} from "./services/storage"
import { updateAgencyPublicBranding } from "./repositories/agencies"
import { runAction } from "@/domains/_shared/action-result"
import {
  requireAgencyAdminRole,
  requireAgencyContext,
} from "@/domains/_shared/current-agency"

type ActionError = { error: string }
type ActionOk = { ok: true }
export type ActionResult = ActionOk | ActionError

type UploadOk = { ok: true; url: string; storagePath: string }
type UploadResult = UploadOk | ActionError

export async function updateAgencyBrandingAction(
  input: PublicBranding
): Promise<ActionResult> {
  return runAction("updateAgencyBrandingAction", async () => {
    const agencyId = await requireAgencyAdminRole()

    const parsed = publicBrandingSchema.safeParse(input)
    if (!parsed.success) {
      return { error: "Dados inválidos." }
    }

    const finalBranding = applyAccentContrast(parsed.data)
    await updateAgencyPublicBranding(agencyId, finalBranding)

    return { ok: true as const }
  }) as Promise<ActionResult>
}

export async function uploadAgencyLogoAction(
  formData: FormData
): Promise<UploadResult> {
  return runAction("uploadAgencyLogoAction", async () => {
    const agencyId = await requireAgencyAdminRole()
    const file = formData.get("file")

    if (!(file instanceof File)) {
      return { error: "Nenhum arquivo selecionado." }
    }

    const result = await uploadAgencyLogo(agencyId, file)
    if (!result.ok) {
      return { error: result.error }
    }

    return {
      ok: true as const,
      url: result.url,
      storagePath: result.storagePath,
    }
  }) as Promise<UploadResult>
}

export async function removeAgencyLogoAction(input: {
  storagePath: string
}): Promise<ActionResult> {
  return runAction("removeAgencyLogoAction", async () => {
    if (!input.storagePath) {
      return { error: "Caminho do logo ausente." }
    }
    // Must verify admin role + return the agency_id from the session.
    // Using getCurrentAgencyId() alone would let any agency member delete
    // the agency's logo — Storage RLS prevents the cross-agency write but
    // still authorizes the in-agency caller (RLS = per-agency, not
    // per-role). RLS is the backstop; the role check is the front line.
    const ctx = await requireAgencyContext()
    const agencyId = ctx.agencyId

    // Defense-in-depth: ensure the path belongs to the caller's agency.
    if (!input.storagePath.startsWith(`${agencyId}/`)) {
      console.error(
        "[removeAgencyLogoAction] storage path does not belong to caller agency",
        {
          agencyId,
          pathPrefix: input.storagePath.slice(0, 6),
        }
      )
      return { error: "Logo não encontrado." }
    }

    const result = await deleteAgencyLogo(input.storagePath)
    if (!result.ok) {
      return { error: result.error }
    }

    return { ok: true as const }
  }) as Promise<ActionResult>
}
