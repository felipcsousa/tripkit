"use server"

import "server-only"

import {
  AgencyRoleError,
  requireAgencyAdminRole,
} from "@/domains/_shared/current-agency"
import {
  publicBrandingSchema,
  type PublicBranding,
} from "./schemas/branding"
import { applyAccentContrast } from "./services/agencies"
import {
  deleteAgencyLogo,
  uploadAgencyLogo,
} from "./services/storage"
import { updateAgencyPublicBranding } from "./repositories/agencies"

type ActionError = { ok: false; error: string }
type ActionOk = { ok: true }
type ActionResult = ActionOk | ActionError

export async function updateAgencyBrandingAction(
  input: PublicBranding
): Promise<ActionResult> {
  try {
    const agencyId = await requireAgencyAdminRole()

    const parsed = publicBrandingSchema.safeParse(input)
    if (!parsed.success) {
      return { ok: false, error: "Dados inválidos." }
    }

    const finalBranding = applyAccentContrast(parsed.data)
    await updateAgencyPublicBranding(agencyId, finalBranding)

    return { ok: true }
  } catch (err) {
    if (err instanceof AgencyRoleError) {
      return { ok: false, error: err.message }
    }
    console.error("[updateAgencyBrandingAction]", err)
    return {
      ok: false,
      error: "Não foi possível salvar. Tente novamente.",
    }
  }
}

export async function uploadAgencyLogoAction(
  formData: FormData
): Promise<
  | { ok: true; url: string; storagePath: string }
  | ActionError
> {
  try {
    const agencyId = await requireAgencyAdminRole()
    const file = formData.get("file")

    if (!(file instanceof File)) {
      return { ok: false, error: "Nenhum arquivo selecionado." }
    }

    const result = await uploadAgencyLogo(agencyId, file)
    if (!result.ok) {
      return { ok: false, error: result.error }
    }

    return {
      ok: true,
      url: result.url,
      storagePath: result.storagePath,
    }
  } catch (err) {
    if (err instanceof AgencyRoleError) {
      return { ok: false, error: err.message }
    }
    console.error("[uploadAgencyLogoAction]", err)
    return {
      ok: false,
      error: "Não foi possível enviar o arquivo. Tente novamente.",
    }
  }
}

export async function removeAgencyLogoAction(input: {
  storagePath: string
}): Promise<ActionResult> {
  try {
    if (!input.storagePath) {
      return { ok: false, error: "Caminho do logo ausente." }
    }
    const agencyId = await requireAgencyAdminRole()

    // Defense-in-depth: ensure the path belongs to the caller's agency.
    // Storage RLS already enforces this, but an explicit check surfaces a
    // localized error before hitting the network.
    if (!input.storagePath.startsWith(`${agencyId}/`)) {
      console.error(
        "[removeAgencyLogoAction] path does not belong to caller agency",
        { storagePath: input.storagePath, agencyId }
      )
      return { ok: false, error: "Logo não encontrado." }
    }

    const result = await deleteAgencyLogo(input.storagePath)
    if (!result.ok) {
      return { ok: false, error: result.error }
    }

    return { ok: true }
  } catch (err) {
    if (err instanceof AgencyRoleError) {
      return { ok: false, error: err.message }
    }
    console.error("[removeAgencyLogoAction]", err)
    return {
      ok: false,
      error: "Não foi possível remover o logo. Tente novamente.",
    }
  }
}
