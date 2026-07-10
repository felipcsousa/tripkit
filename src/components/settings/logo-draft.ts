import type { Logo, PublicBranding } from "@/domains/agencies"

export type LogoDraft =
  | { kind: "unchanged" }
  | { kind: "file"; file: File; previewUrl: string }
  | { kind: "removed" }
  | { kind: "uploaded-pending-db"; logo: Logo }

/** Logo shown in uploader + live preview for the current draft. */
export function resolvePreviewLogo(
  branding: PublicBranding,
  draft: LogoDraft
): Logo | null {
  if (draft.kind === "removed") return null
  if (draft.kind === "file") {
    return { value: draft.previewUrl, storagePath: null }
  }
  if (draft.kind === "uploaded-pending-db") return draft.logo
  return branding.logo ?? null
}

export function revokeFileDraft(draft: LogoDraft) {
  if (draft.kind === "file") {
    URL.revokeObjectURL(draft.previewUrl)
  }
}

/**
 * Branding payload for publish: keep last known logo reference so the
 * action can delete the old storage path. Final logo is derived server-side
 * from removeLogo + upload + branding.logo (S3).
 */
export function brandingPayloadForPublish(
  branding: PublicBranding,
  draft: LogoDraft
): PublicBranding {
  if (draft.kind === "uploaded-pending-db") {
    return { ...branding, logo: draft.logo }
  }
  // removed / file / unchanged: leave published logo on branding for oldPath
  return { ...branding, logo: branding.logo ?? null }
}

export function isRemoveLogoDraft(draft: LogoDraft): boolean {
  return draft.kind === "removed"
}

export function fileFromLogoDraft(draft: LogoDraft): File | null {
  return draft.kind === "file" ? draft.file : null
}
