import { z } from "zod"
import type { CSSProperties } from "react"

export const hexColorSchema = z
  .string()
  .max(7)
  .regex(/^#[0-9A-Fa-f]{6}$/, "Cor inválida. Use o formato #RRGGBB.")

export const accentSchema = z.object({
  bg: hexColorSchema,
  fg: hexColorSchema,
})

export const logoSchema = z.object({
  value: z
    .string()
    .max(2000)
    .url()
    .refine(
      (url) => url.startsWith("http://") || url.startsWith("https://"),
      "Use um link http ou https."
    ),
  storagePath: z.string().max(500).nullable(),
})

export const messagesSchema = z.object({
  success: z.string().max(280).nullable(),
  closed: z.string().max(280).nullable(),
  deadline_passed: z.string().max(280).nullable(),
})

export const publicBrandingSchema = z.object({
  logo: logoSchema.nullable().optional(),
  accent: accentSchema.nullable().optional(),
  copy: messagesSchema.nullable().optional(),
})

export type Accent = z.infer<typeof accentSchema>
export type Logo = z.infer<typeof logoSchema>
export type Messages = z.infer<typeof messagesSchema>
export type PublicBranding = z.infer<typeof publicBrandingSchema>

/**
 * Returns the React `style` prop that injects `--agency-accent` and
 * `--agency-accent-fg` CSS variables into a subtree. Use on any wrapper
 * that contains elements using `bg-[var(--agency-accent)]` and similar
 * arbitrary-value classes. Returns `undefined` when no accent is set so
 * the consumer can spread it cleanly into a `style` prop.
 */
export function accentStyle(branding: PublicBranding | null): CSSProperties | undefined {
  if (!branding?.accent) return undefined
  return {
    "--agency-accent": branding.accent.bg,
    "--agency-accent-fg": branding.accent.fg,
  } as CSSProperties
}
