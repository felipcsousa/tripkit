"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useDebouncedCallback } from "./use-debounced-callback"

export type AutoSaveStatus = "idle" | "saving" | "saved" | "error"

type SaveResult = { ok: true } | { ok: false; error: string }
type SaveFn<T> = (patch: T) => Promise<SaveResult>

export interface UseDebouncedAutoSaveResult<T> {
  status: AutoSaveStatus
  error: string | null
  patch: (patch: T) => void
  flush: () => void
}

export function useDebouncedAutoSave<T extends object>(
  save: SaveFn<T>,
  options: { delay?: number } = {}
): UseDebouncedAutoSaveResult<T> {
  const delay = options.delay ?? 400
  const [status, setStatus] = useState<AutoSaveStatus>("idle")
  const [error, setError] = useState<string | null>(null)
  const pending = useRef<T | null>(null)
  const saveRef = useRef(save)
  useEffect(() => {
    saveRef.current = save
  })

  const performSave = useCallback(async (patch: T) => {
    setStatus("saving")
    setError(null)
    const result = await saveRef.current(patch)
    if (result.ok) {
      setStatus("saved")
      setError(null)
    } else {
      setStatus("error")
      setError(result.error)
    }
  }, [])

  const debounced = useDebouncedCallback<(...args: [T]) => void>(performSave, delay)

  const patch = useCallback(
    (next: T) => {
      pending.current = next
      debounced(next)
    },
    [debounced]
  )

  const flush = useCallback(() => {
    pending.current = null
    debounced.flush()
  }, [debounced])

  return { status, error, patch, flush }
}
