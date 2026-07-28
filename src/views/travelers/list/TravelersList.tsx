"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { CustomerListEmpty } from "@/components/customers/customer-list-empty"
import { CustomerSearchInput } from "@/components/customers/customer-search-input"
import { CustomerSummary } from "@/components/customers/customer-summary"
import { toCustomerListViewFromCustomerView } from "@/components/customers/customer-summary-adapters"
import {
  DirectoryMobileStack,
  DirectoryTable,
  DirectoryTableHeader,
} from "@/components/ui/directory-table"
import { Skeleton } from "@/components/ui/skeleton"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { useIsMobile } from "@/hooks/use-is-mobile"
import { useTravelersList } from "./use-travelers-list"
import {
  TRAVELERS_DIRECTORY_COLUMNS,
  TRAVELERS_DIRECTORY_GRID,
} from "./travelers-directory-columns"
import type { CustomersPageResult } from "@/domains/travelers"

interface TravelersListProps {
  initialPage: CustomersPageResult
}

/**
 * Neutral stand-in while `useIsMobile()` is still `undefined` (SSR / first
 * paint). Next prerenders Client Components to HTML before `matchMedia`
 * runs; painting mobile cards or the desktop table here would flash the
 * wrong surface on the other breakpoint. AGENTS.md also forbids dual
 * hidden DOM (`md:hidden` + `hidden md:block`) as the default for this
 * nullable-hook contract — one tree after resolve, placeholder before.
 */
function TravelersDirectoryPending({ rowCount }: { rowCount: number }) {
  const n = Math.min(Math.max(rowCount, 1), 6)
  return (
    <div
      data-testid="travelers-directory-pending"
      aria-busy="true"
      aria-live="polite"
      className="space-y-3"
    >
      {Array.from({ length: n }).map((_, i) => (
        <div
          key={i}
          className="flex items-center gap-3 border-t border-border-hairline py-3.5 first:border-t-0"
        >
          <Skeleton className="size-10 shrink-0 rounded-lg" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <Skeleton className="h-4 w-40 max-w-full" />
            <Skeleton className="h-3 w-56 max-w-full" />
          </div>
          <Skeleton className="h-5 w-16 shrink-0 rounded-full" />
        </div>
      ))}
    </div>
  )
}

function TravelersDirectoryBody({
  isMobile,
  rows,
}: {
  isMobile: boolean | undefined
  rows: CustomersPageResult["rows"]
}) {
  if (isMobile === undefined) {
    return <TravelersDirectoryPending rowCount={rows.length} />
  }

  if (isMobile) {
    return (
      <DirectoryMobileStack>
        {rows.map((c) => (
          <CustomerSummary
            key={c.id}
            customer={toCustomerListViewFromCustomerView(c)}
            variant="mobile-card"
          />
        ))}
      </DirectoryMobileStack>
    )
  }

  return (
    <DirectoryTable aria-label="Lista de clientes">
      <DirectoryTableHeader
        columns={TRAVELERS_DIRECTORY_COLUMNS}
        gridClassName={TRAVELERS_DIRECTORY_GRID}
      />
      {rows.map((c) => (
        <CustomerSummary
          key={c.id}
          customer={toCustomerListViewFromCustomerView(c)}
          variant="list-row"
        />
      ))}
    </DirectoryTable>
  )
}

export function TravelersList({ initialPage }: TravelersListProps) {
  const [search, setSearch] = useState("")
  const debouncedSearch = useDebouncedValue(search, 250)
  const { pages, fetchNextPage, hasNextPage, isFetchingNextPage } = useTravelersList({
    initialPage,
    search: debouncedSearch,
    initialSearch: "",
  })

  const allRows = pages.flatMap((p: CustomersPageResult) => p.rows)
  const isMobile = useIsMobile()
  const hasAnyCustomer = initialPage.totalCount > 0
  const noSearchResults =
    hasAnyCustomer && allRows.length === 0 && search.length > 0

  if (!hasAnyCustomer) {
    return <CustomerListEmpty kind="no-data" />
  }

  if (noSearchResults) {
    return (
      <div className="space-y-4">
        <CustomerSearchInput value={search} onChange={setSearch} />
        <CustomerListEmpty
          kind="no-search-results"
          searchTerm={search}
          onClearSearch={() => setSearch("")}
        />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <CustomerSearchInput value={search} onChange={setSearch} />
      <TravelersDirectoryBody isMobile={isMobile} rows={allRows} />
      {hasNextPage && isMobile !== undefined && (
        <div className="flex justify-center">
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchNextPage()}
            disabled={isFetchingNextPage}
          >
            {isFetchingNextPage ? "Carregando..." : "Carregar mais"}
          </Button>
        </div>
      )}
    </div>
  )
}
