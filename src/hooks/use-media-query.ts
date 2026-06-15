"use client"

import { useEffect, useState } from "react"

export function useMediaQuery(query: string): [boolean | null, boolean] {
  const [matches, setMatches] = useState<boolean | null>(null)
  const [isResolved, setIsResolved] = useState(false)

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) {
      return
    }
    const mql = window.matchMedia(query)
    // eslint-disable-next-line react-hooks/set-state-in-effect -- bridge from external matchMedia into React state on mount
    setMatches(mql.matches)
    setIsResolved(true)
    const handler = (e: MediaQueryListEvent) => setMatches(e.matches)
    mql.addEventListener("change", handler)
    return () => mql.removeEventListener("change", handler)
  }, [query])

  return [matches, isResolved]
}
