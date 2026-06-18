/**
 * Computes a contrasting foreground color (either #FFFFFF or #1A1A1A)
 * for a given background hex color, using WCAG relative luminance.
 *
 * Returns white if the background luminance is below 0.5, else off-black.
 * The off-black (#1A1A1A) matches the tripkit warm palette.
 */
export function computeAccentForeground(bg: `#${string}`): `#${string}` {
  const hex = bg.slice(1).toUpperCase()
  const r = parseInt(hex.slice(0, 2), 16) / 255
  const g = parseInt(hex.slice(2, 4), 16) / 255
  const b = parseInt(hex.slice(4, 6), 16) / 255

  const linearize = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)

  const R = linearize(r)
  const G = linearize(g)
  const B = linearize(b)

  const luminance = 0.2126 * R + 0.7152 * G + 0.0722 * B

  return luminance < 0.5 ? "#FFFFFF" : "#1A1A1A"
}
