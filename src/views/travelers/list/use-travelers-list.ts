"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import type { CustomersPageResult } from "@/domains/travelers"

interface UseTravelersListArgs {
  initialPage: CustomersPageResult
  search: string
  initialSearch?: string
}

async function fetchPage(search: string, offset: number): Promise<CustomersPageResult> {
  const params = new URLSearchParams()
  if (search) params.set("search", search)
  if (offset > 0) params.set("offset", String(offset))
  const res = await fetch(`/api/travelers?${params.toString()}`)
  if (!res.ok) throw new Error("Falha ao carregar clientes.")
  return (await res.json()) as CustomersPageResult
}

export function useTravelersList({ initialPage, search, initialSearch = "" }: UseTravelersListArgs) {
  const [pages, setPages] = useState<CustomersPageResult[]>([initialPage])
  const [nextOffset, setNextOffset] = useState<number | null>(initialPage.nextOffset)
  const [isFetchingNextPage, setIsFetchingNextPage] = useState(false)
  const skippedFirstRef = useRef(true)

  useEffect(() => {
    const isInitialMount = skippedFirstRef.current && search === initialSearch
    skippedFirstRef.current = false
    if (isInitialMount) return

    let cancelled = false
    fetchPage(search, 0)
      .then((page) => {
        if (cancelled) return
        setPages([page])
        setNextOffset(page.nextOffset)
      })
      .catch((err) => {
        if (cancelled) return
        console.error("[useTravelersList] fetch failed", err)
      })
    return () => {
      cancelled = true
    }
  }, [search, initialSearch])

  const fetchNextPage = useCallback(async () => {
    if (nextOffset === null || isFetchingNextPage) return
    setIsFetchingNextPage(true)
    try {
      const page = await fetchPage(search, nextOffset)
      setPages((prev) => [...prev, page])
      setNextOffset(page.nextOffset)
    } finally {
      setIsFetchingNextPage(false)
    }
  }, [search, nextOffset, isFetchingNextPage])

  return {
    pages,
    fetchNextPage,
    hasNextPage: nextOffset !== null,
    isFetchingNextPage,
  }
}
