import "server-only"

import { createClient } from "@/integrations/supabase/server"

const MAX_FILE_SIZE = 524288 // 500 KB
const ALLOWED_MIME_TYPES = ["image/png", "image/jpeg", "image/webp"] as const
const BUCKET_ID = "agency-logos"

export type LogoValidation =
  | { ok: true }
  | { ok: false; error: string }

export type LogoUploadResult =
  | { ok: true; url: string; storagePath: string }
  | { ok: false; error: string }

export type LogoDeleteResult =
  | { ok: true }
  | { ok: false; error: string }

export function validateLogoFile(file: File): LogoValidation {
  if (!ALLOWED_MIME_TYPES.includes(file.type as (typeof ALLOWED_MIME_TYPES)[number])) {
    return { ok: false, error: "Tipo de arquivo não permitido." }
  }
  if (file.size > MAX_FILE_SIZE) {
    return { ok: false, error: "Arquivo excede 500 KB." }
  }
  return { ok: true }
}

export function buildLogoPath(agencyId: string, ext: string): string {
  return `${agencyId}/logo-${Date.now()}.${ext}`
}

function mimeToExt(mime: string): string {
  switch (mime) {
    case "image/png":
      return "png"
    case "image/jpeg":
      return "jpg"
    case "image/webp":
      return "webp"
    default:
      return "bin"
  }
}

export async function uploadAgencyLogo(
  agencyId: string,
  file: File
): Promise<LogoUploadResult> {
  const validation = validateLogoFile(file)
  if (!validation.ok) {
    return { ok: false, error: validation.error }
  }

  const storagePath = buildLogoPath(agencyId, mimeToExt(file.type))

  try {
    const supabase = await createClient()
    const { error } = await supabase.storage
      .from(BUCKET_ID)
      .upload(storagePath, file, {
        cacheControl: "3600",
        upsert: true,
        contentType: file.type,
      })

    if (error) {
      console.error("[uploadAgencyLogo] storage error", error)
      return {
        ok: false,
        error: "Não foi possível enviar o arquivo. Tente novamente.",
      }
    }

    const { data: publicData } = supabase.storage
      .from(BUCKET_ID)
      .getPublicUrl(storagePath)

    return {
      ok: true,
      url: publicData.publicUrl,
      storagePath,
    }
  } catch (err) {
    console.error("[uploadAgencyLogo] unexpected error", err)
    return {
      ok: false,
      error: "Não foi possível enviar o arquivo. Tente novamente.",
    }
  }
}

export async function deleteAgencyLogo(
  storagePath: string
): Promise<LogoDeleteResult> {
  try {
    const supabase = await createClient()
    const { error } = await supabase.storage
      .from(BUCKET_ID)
      .remove([storagePath])

    if (error) {
      console.error("[deleteAgencyLogo] storage error", error)
      return { ok: false, error: "Logo não encontrado." }
    }

    return { ok: true }
  } catch (err) {
    console.error("[deleteAgencyLogo] unexpected error", err)
    return { ok: false, error: "Logo não encontrado." }
  }
}
