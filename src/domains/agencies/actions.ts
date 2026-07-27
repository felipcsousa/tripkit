"use server"

import "server-only"

import { publicBrandingSchema, type PublicBranding } from "./schemas/branding"
import { applyAccentContrast } from "./services/agencies"
import { normalizePublicBranding } from "./services/normalize-branding"
import {
  deleteAgencyLogo,
  uploadAgencyLogo,
} from "./services/storage"
import { updateAgencyPublicBranding } from "./repositories/agencies"
import { AgencyRoleError } from "@/domains/_shared/errors"
import { GENERIC_ACTION_ERROR } from "@/domains/_shared/run-action"
import { requireAgencyContext } from "@/domains/_shared/current-agency"

export type PublishAgencyBrandingInput = {
  branding: PublicBranding
  /** When true, final logo is null regardless of branding.logo (used for oldPath delete). */
  removeLogo?: boolean
}

export type PublishAgencyBrandingResult =
  | { ok: true; branding: PublicBranding }
  | { error: string; uploadedLogo?: { value: string; storagePath: string } }

/**
 * Single publish path for agency branding (B1).
 * Owns final logo derivation: removeLogo | uploaded file | branding.logo.
 *
 * Multi-branch result (uploadedLogo on partial failure) — not ActionResult;
 * keep local try/catch instead of runAction.
 */
export async function publishAgencyBrandingAction(
  input: PublishAgencyBrandingInput,
  formData?: FormData
): Promise<PublishAgencyBrandingResult> {
  try {
    const { agencyId } = await requireAgencyContext()

    let uploadedLogo: { value: string; storagePath: string } | null = null

    const file = formData?.get("file")
    if (file instanceof File) {
      const uploadResult = await uploadAgencyLogo(agencyId, file)
      if (!uploadResult.ok) {
        return {
          error: "Não foi possível enviar o logo. Nada foi publicado.",
        }
      }
      uploadedLogo = {
        value: uploadResult.url,
        storagePath: uploadResult.storagePath,
      }
    }

    // Action is the single source of truth for final logo (S3).
    const logo = input.removeLogo
      ? null
      : uploadedLogo
        ? uploadedLogo
        : (input.branding.logo ?? null)

    const final = applyAccentContrast(
      normalizePublicBranding({ ...input.branding, logo })
    )

    const parsed = publicBrandingSchema.safeParse(final)
    if (!parsed.success) {
      return { error: "Dados inválidos." }
    }

    try {
      await updateAgencyPublicBranding(agencyId, final)
    } catch (err) {
      if (uploadedLogo) {
        return {
          error:
            "O logo foi enviado, mas a publicação falhou. Tente Salvar de novo.",
          uploadedLogo,
        }
      }
      throw err
    }

    const oldPath = input.branding.logo?.storagePath
    if (oldPath && (input.removeLogo || Boolean(uploadedLogo))) {
      if (!oldPath.startsWith(`${agencyId}/`)) {
        console.error(
          "[publishAgencyBrandingAction] skip delete: path not under caller agency",
          { agencyId, pathPrefix: oldPath.slice(0, 12) }
        )
      } else {
        try {
          await deleteAgencyLogo(oldPath)
        } catch {
          // best-effort cleanup
        }
      }
    }

    return { ok: true as const, branding: final }
  } catch (err) {
    if (err instanceof AgencyRoleError) {
      return { error: err.message }
    }
    console.error(
      "[publishAgencyBrandingAction]",
      err instanceof Error ? err.message : String(err)
    )
    return { error: GENERIC_ACTION_ERROR }
  }
}
