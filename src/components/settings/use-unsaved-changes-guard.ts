"use client"

import { useEffect } from "react"

/**
 * Unsaved-changes guard for the agency branding form (single-consumer).
 *
 * Lives next to that form — not in shared `src/hooks/` — because it attaches
 * a document-level capture listener; mounting two instances would double
 * native confirms (thermonuclear B2).
 *
 * Residual: intercepts same-origin `<a href>` clicks + `beforeunload` only;
 * does not wrap `router.push` / `router.back`.
 */
const CONFIRM_MESSAGE =
  "Há alterações que ainda não foram publicadas no link dos viajantes. Sair sem salvar?"

export function useUnsavedChangesGuard(isDirty: boolean) {
  useEffect(() => {
    if (!isDirty) return

    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ""
    }
    window.addEventListener("beforeunload", onBeforeUnload)
    return () => window.removeEventListener("beforeunload", onBeforeUnload)
  }, [isDirty])

  useEffect(() => {
    if (!isDirty) return

    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null
      const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null
      if (!anchor) return

      const href = anchor.getAttribute("href")
      if (!href || href.startsWith("#")) return

      // Skip new-tab / modified-click gestures (incl. middle-click).
      if (
        anchor.target === "_blank" ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey ||
        e.button === 1
      ) {
        return
      }

      let url: URL
      try {
        url = new URL(href, window.location.origin)
      } catch {
        return
      }

      if (url.origin !== window.location.origin) return
      if (url.pathname === window.location.pathname) return

      const ok = window.confirm(CONFIRM_MESSAGE)
      if (!ok) {
        e.preventDefault()
        e.stopPropagation()
      }
    }

    document.addEventListener("click", onClick, true)
    return () => document.removeEventListener("click", onClick, true)
  }, [isDirty])
}

export { CONFIRM_MESSAGE }
