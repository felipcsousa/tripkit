import "server-only"

import {
  publicBrandingSchema,
  type PublicBranding,
} from "../schemas/branding"
import { computeAccentForeground } from "./contrast"

/**
 * Normalizes raw JSONB (possibly empty object, possibly partial) into
 * the canonical PublicBranding shape with explicit nulls for missing keys.
 * Throws ZodError if shape is invalid.
 */
export function normalizeBranding(
  raw: unknown
): PublicBranding {
  const parsed = publicBrandingSchema.parse(raw)
  return {
    logo: parsed.logo ?? null,
    accent: parsed.accent ?? null,
    copy: parsed.copy ?? null,
  }
}

/**
 * Recomputes accent.fg from accent.bg using WCAG luminance.
 * Use on save to guarantee contrast is always derived server-side
 * (the client can't be trusted to send a correct fg).
 */
export function applyAccentContrast(
  branding: PublicBranding
): PublicBranding {
  if (!branding.accent) return branding
  return {
    ...branding,
    accent: {
      bg: branding.accent.bg,
      fg: computeAccentForeground(
        branding.accent.bg as `#${string}`
      ),
    },
  }
}
