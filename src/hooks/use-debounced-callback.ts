"use client"

import { useCallback, useEffect, useRef } from "react"

export interface DebouncedCallback<T extends (...args: never[]) => void> {
  (...args: Parameters<T>): void
  flush: () => void
  cancel: () => void
}

export function useDebouncedCallback<T extends (...args: never[]) => void>(
  callback: T,
  delay: number
): DebouncedCallback<T> {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const latestArgsRef = useRef<Parameters<T> | null>(null)
  const callbackRef = useRef(callback)

  useEffect(() => {
    callbackRef.current = callback
  })

  const cancel = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
    latestArgsRef.current = null
  }, [])

  const flush = useCallback(() => {
    if (latestArgsRef.current && timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
      const args = latestArgsRef.current
      latestArgsRef.current = null
      callbackRef.current(...args)
    }
  }, [])

  const debounced = useCallback(
    (...args: Parameters<T>) => {
      latestArgsRef.current = args
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => {
        timerRef.current = null
        const a = latestArgsRef.current
        latestArgsRef.current = null
        if (a) callbackRef.current(...a)
      }, delay)
    },
    [delay]
  )

  useEffect(() => () => cancel(), [cancel])

  // eslint-disable-next-line react-hooks/refs -- attaching methods to the callable is intentional
  return Object.assign(debounced, { flush, cancel })
}
