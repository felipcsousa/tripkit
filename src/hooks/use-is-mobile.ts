"use client"

import { useMediaQuery } from "@/hooks/use-media-query"

/**
 * Nullable mobile breakpoint hook. Returns `undefined` during SSR and
 * before hydration, then `true`/`false` after. AGENTS.md mandates a
 * nullable mobile hook to avoid hidden DOM bloat from `md:hidden`.
 *
 * Breakpoint matches the Tailwind `md` (768px) boundary: anything below
 * 768px is mobile.
 */
export function useIsMobile(): boolean | undefined {
  return useMediaQuery("(max-width: 767px)")
}
