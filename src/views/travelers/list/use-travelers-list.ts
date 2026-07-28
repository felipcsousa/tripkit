"use client"

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { showError } from "@/lib/feedback"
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
  const generationRef = useRef(0)
  const searchRef = useRef(search)
  const [loadedSearch, setLoadedSearch] = useState<string | null>(initialSearch)
  const isCurrentSearchLoaded = loadedSearch === search

  useLayoutEffect(() => {
    if (searchRef.current === search) return
    searchRef.current = search
    generationRef.current += 1
    setLoadedSearch(null)
  }, [search])


  useEffect(() => {
    const isInitialMount = skippedFirstRef.current && search === initialSearch
    skippedFirstRef.current = false
    if (isInitialMount) return

    const generation = generationRef.current
    setIsFetchingNextPage(false)
    setNextOffset(null)
    let cancelled = false
    fetchPage(search, 0)
      .then((page) => {
        if (cancelled) return
        if (generationRef.current !== generation) return
        setLoadedSearch(search)
        setPages([page])
        setNextOffset(page.nextOffset)
      })
      .catch(() => {
        if (cancelled) return
        if (generationRef.current !== generation) return
        showError("Não foi possível buscar clientes.")
      })
    return () => {
      cancelled = true
    }
  }, [search, initialSearch])

  const fetchNextPage = useCallback(async () => {
    if (!isCurrentSearchLoaded || nextOffset === null || isFetchingNextPage) return
    const generation = generationRef.current
    setIsFetchingNextPage(true)
    try {
      const page = await fetchPage(search, nextOffset)
      if (generationRef.current !== generation) return
      setPages((prev) => [...prev, page])
      setNextOffset(page.nextOffset)
    } finally {
      if (generationRef.current === generation) {
        setIsFetchingNextPage(false)
      }
    }
  }, [search, nextOffset, isFetchingNextPage, isCurrentSearchLoaded])

  return {
    pages,
    fetchNextPage,
    hasNextPage: isCurrentSearchLoaded && nextOffset !== null,
    isFetchingNextPage,
  }
}
