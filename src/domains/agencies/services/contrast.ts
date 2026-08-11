/**
 * Hex color helpers. Callers should pass #RRGGBB validated by `hexColorSchema`
 * (or equivalent). Accepting `string` avoids ubiquitous `as \`#${string}\``
 * casts at the schema boundary (thermonuclear B1).
 */

/**
 * WCAG relative luminance 0–1 for #RRGGBB.
 * https://www.w3.org/TR/WCAG21/#dfn-relative-luminance
 */
export function relativeLuminance(hex: string): number {
  const normalized = hex.replace(/^#/, "").toUpperCase()
  const r = parseInt(normalized.slice(0, 2), 16) / 255
  const g = parseInt(normalized.slice(2, 4), 16) / 255
  const b = parseInt(normalized.slice(4, 6), 16) / 255

  const linearize = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)

  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b)
}

/**
 * WCAG contrast ratio between two colors (1–21).
 * https://www.w3.org/TR/WCAG21/#dfn-contrast-ratio
 */
export function contrastRatio(fg: string, bg: string): number {
  const L1 = relativeLuminance(fg)
  const L2 = relativeLuminance(bg)
  const lighter = Math.max(L1, L2)
  const darker = Math.min(L1, L2)
  return (lighter + 0.05) / (darker + 0.05)
}

/** True when pair fails WCAG AA for normal text (4.5:1). */
export function isLowContrastPair(fg: string, bg: string): boolean {
  return contrastRatio(fg, bg) < 4.5
}

/**
 * Computes the strongest accessible foreground color for a background.
 * Public branding buttons use normal-size text, so the selected pair must
 * meet WCAG AA (4.5:1), not merely appear dark or light by luminance.
 */
export function computeAccentForeground(bg: string): `#${string}` {
  const candidates = ["#FFFFFF", "#1A1A1A"] as const
  return candidates.reduce((best, candidate) =>
    contrastRatio(candidate, bg) > contrastRatio(best, bg) ? candidate : best
  )
}
