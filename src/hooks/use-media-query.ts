"use client"

import { useEffect, useState } from "react"

/**
 * SSR-safe media query hook. Returns `undefined` during SSR / before
 * hydration, and `true`/`false` after.
 *
 * AGENTS.md mandates: "use a nullable mobile hook that returns
 * undefined during SSR (avoiding hidden DOM bloat from md:hidden),
 * then true/false after hydration."
 *
 * The previous API returned a `[boolean | null, boolean]` tuple with
 * three distinct states — only one of which was actually consumed —
 * which led to silent SSR-unsafe render paths.
 *
 * Usage:
 *   const isMobile = useMediaQuery("(max-width: 767px)")
 *   return isMobile === false ? <Desktop /> : <MobileOrSkeleton />
 */
export function useMediaQuery(query: string): boolean | undefined {
  const [matches, setMatches] = useState<boolean | undefined>(undefined)

  useEffect(() => {
    // Effects only run in the browser, so `window` is always defined here.
    // The `matchMedia` check guards against older test environments / SSR
    // polyfills where window.matchMedia is missing entirely.
    if (!window.matchMedia) return
    const mql = window.matchMedia(query)
    const handler = (e: MediaQueryListEvent) => setMatches(e.matches)
    // Documented sync-from-external-system: the first paint must reflect
    // the real matchMedia value, but `window` is unavailable during SSR
    // so the initial state is `undefined` and this effect bridges the
    // browser value into React. The `react-hooks/set-state-in-effect`
    // rule fires here; the suppression is intentional.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMatches(mql.matches)
    mql.addEventListener("change", handler)
    return () => mql.removeEventListener("change", handler)
  }, [query])

  return matches
}
