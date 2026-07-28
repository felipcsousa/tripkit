/**
 * Allowlist for URLs that may be used as `<img src>` or CSS
 * `background-image`. Rejects `javascript:`, `data:`, and other unsafe
 * protocols even if the upstream schema filters them — defense in depth
 * for any render path that echoes a tenant-controlled URL into the DOM.
 *
 * Used by:
 * - `src/app/(public)/f/[agencySlug]/[tripSlug]/page.tsx` (cover image)
 * - `src/components/settings/mock-public-form.tsx` (settings preview)
 */
export function isSafeImageUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    return parsed.protocol === "http:" || parsed.protocol === "https:"
  } catch {
    return false
  }
}