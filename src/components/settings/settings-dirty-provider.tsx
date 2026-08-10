"use client"

/**
 * Settings-scoped dirty-state provider.
 *
 * Multiple settings surfaces (agency branding, message template editor)
 * can independently report dirty state by stable id. The provider owns
 * a single document-level capture listener and a single beforeunload
 * guard, regardless of how many descendants call `useSettingsDirtyState`.
 *
 * Two-context split:
 *  - `SettingsDirtySetterContext` is identity-stable for the lifetime of
 *    the provider. It carries only the dirty-state mutator that the
 *    registration hook needs. Keeping it stable means consumer effects
 *    that depend on it never re-run just because reader state changed.
 *  - `SettingsDirtyReaderContext` changes whenever the dirty set changes
 *    so consumers re-render to observe `dirtyIds`/`hasAnyDirty`. Only
 *    the dialog and read-only consumers touch this context.
 *
 * Contract:
 *  - At most ONE document click listener and ONE beforeunload listener
 *    are attached, no matter how many dirty ids are active.
 *  - Same-origin navigation attempts while dirty surface a project
 *    dialog (built on `ResponsiveConfirm`) with explicit "Sair sem
 *    salvar" and "Continuar editando" CTAs. The provider never calls
 *    `window.confirm`.
 *  - On accept, registered dirty state is discarded and the queued
 *    navigation runs. On cancel, the dialog closes and the route/state
 *    are preserved.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import {
  ResponsiveConfirm,
  ResponsiveConfirmBody,
  ResponsiveConfirmFooter,
} from "@/components/ui/responsive-confirm"
import { Button } from "@/components/ui/button"

type DirtyStateMap = Record<string, boolean>

type PendingNav = {
  href: string
  fromAnchor: boolean
}

/**
 * Identity-stable setter context. The setter closes over `setDirtyMap`,
 * which is itself identity-stable; consumers mounting
 * `useSettingsDirtyState` depend on this context but their effects never
 * re-run on unrelated re-renders.
 */
export type SettingsDirtySetterContextValue = {
  setDirty: (id: string, isDirty: boolean) => void
}

const SettingsDirtySetterContext =
  createContext<SettingsDirtySetterContextValue | null>(null)

/**
 * Changing reader context. Re-renders consumers whenever the dirty set
 * itself changes so the dialog and read-only consumers can react.
 */
export type SettingsDirtyReaderContextValue = {
  dirtyIds: ReadonlyArray<string>
  hasAnyDirty: boolean
  requestNavigation: (href: string) => boolean
}

const SettingsDirtyReaderContext =
  createContext<SettingsDirtyReaderContextValue | null>(null)

export { SettingsDirtyReaderContext }

/**
 * Register a dirty source by stable id.
 *
 * When `isDirty` is true the id joins the dirty set; on false (or
 * unmount) it is removed so an accepted navigation later does not throw
 * away unrelated state.
 *
 * The effect intentionally depends only on `[id, isDirty]`. The setter
 * context is identity-stable so it does not appear in deps. Cleanup
 * always clears the previous id, so an id change while dirty cannot
 * leave a stale registration behind.
 */
export function useSettingsDirtyState(id: string, isDirty: boolean): void {
  // Tolerant when the provider is missing — focused component tests and
  // story mounts commonly render dirty surfaces in isolation. The hook
  // is a no-op without a provider.
  const setterCtx = useContext(SettingsDirtySetterContext)

  useEffect(() => {
    setterCtx?.setDirty(id, isDirty)
    return () => {
      setterCtx?.setDirty(id, false)
    }
    // setterCtx is identity-stable; intentionally not in deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, isDirty])
}

export type SettingsDirtyProviderProps = {
  children: ReactNode
}

export function SettingsDirtyProvider({ children }: SettingsDirtyProviderProps) {
  const [dirtyMap, setDirtyMap] = useState<DirtyStateMap>({})
  const [pendingNav, setPendingNav] = useState<PendingNav | null>(null)

  const dirtyIds = useMemo(
    () => Object.keys(dirtyMap).filter((id) => dirtyMap[id]),
    [dirtyMap],
  )
  const hasAnyDirty = dirtyIds.length > 0

  // Identity-stable setter that closes over `setDirtyMap` (which itself
  // is stable across renders). This is the only mutator the registration
  // hook ever sees.
  const setDirty = useCallback((id: string, isDirty: boolean) => {
    setDirtyMap((prev) => {
      const had = prev[id] === true
      if (isDirty) {
        if (had) return prev
        return { ...prev, [id]: true }
      }
      if (!had && !(id in prev)) return prev
      const next = { ...prev }
      delete next[id]
      return next
    })
  }, [])

  const setterCtxValue = useMemo<SettingsDirtySetterContextValue>(
    () => ({ setDirty }),
    [setDirty],
  )

  const clearDirty = useCallback(() => {
    setDirtyMap({})
  }, [])

  const requestNavigation = useCallback(
    (href: string): boolean => {
      if (!hasAnyDirty) return true
      setPendingNav({ href, fromAnchor: false })
      return false
    },
    [hasAnyDirty],
  )

  const readerCtxValue = useMemo<SettingsDirtyReaderContextValue>(
    () => ({
      dirtyIds,
      hasAnyDirty,
      requestNavigation,
    }),
    [dirtyIds, hasAnyDirty, requestNavigation],
  )

  // Single document click listener; attached only while dirty.
  useEffect(() => {
    if (!hasAnyDirty) return

    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null
      const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null
      if (!anchor) return

      const href = anchor.getAttribute("href")
      if (!href || href.startsWith("#")) return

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

      e.preventDefault()
      e.stopPropagation()
      setPendingNav({ href: url.toString(), fromAnchor: true })
    }

    document.addEventListener("click", onClick, true)
    return () => document.removeEventListener("click", onClick, true)
  }, [hasAnyDirty])

  // Single beforeunload guard.
  useEffect(() => {
    if (!hasAnyDirty) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ""
    }
    window.addEventListener("beforeunload", onBeforeUnload)
    return () => window.removeEventListener("beforeunload", onBeforeUnload)
  }, [hasAnyDirty])

  const handleDiscard = useCallback(() => {
    if (!pendingNav) return
    const href = pendingNav.href
    setPendingNav(null)
    clearDirty()
    window.location.assign(href)
  }, [pendingNav, clearDirty])

  const handleCancel = useCallback(() => {
    setPendingNav(null)
  }, [])

  return (
    <SettingsDirtySetterContext.Provider value={setterCtxValue}>
      <SettingsDirtyReaderContext.Provider value={readerCtxValue}>
        {children}
        <ResponsiveConfirm
          open={pendingNav !== null}
          onOpenChange={(open) => {
            if (!open) setPendingNav(null)
          }}
          title="Alterações não salvas"
          description="Há alterações que ainda não foram publicadas. Sair desta aba sem salvar?"
          showCloseButton={false}
          scrim="strong"
        >
          <ResponsiveConfirmBody>
            <p className="text-sm text-muted-foreground">
              Suas edições serão descartadas. Você pode voltar depois e
              refazer as alterações, se precisar.
            </p>
          </ResponsiveConfirmBody>
          <ResponsiveConfirmFooter className="flex-row gap-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <Button
              type="button"
              variant="ghost"
              onClick={handleCancel}
              className="flex-1"
              data-testid="settings-dirty-cancel"
            >
              Continuar editando
            </Button>
            <Button
              type="button"
              variant="dark"
              onClick={handleDiscard}
              className="flex-1"
              data-testid="settings-dirty-discard"
            >
              Sair sem salvar
            </Button>
          </ResponsiveConfirmFooter>
        </ResponsiveConfirm>
      </SettingsDirtyReaderContext.Provider>
    </SettingsDirtySetterContext.Provider>
  )
}

export default SettingsDirtyProvider
