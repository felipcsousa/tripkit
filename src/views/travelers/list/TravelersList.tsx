"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { CustomerListEmpty } from "@/components/customers/customer-list-empty"
import { CustomerSearchInput } from "@/components/customers/customer-search-input"
import { CustomerSummary } from "@/components/customers/customer-summary"
import { toCustomerListViewFromCustomerView } from "@/components/customers/customer-summary-adapters"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { useTravelersList } from "./use-travelers-list"
import type { CustomersPageResult } from "@/domains/travelers"

interface TravelersListProps {
  initialPage: CustomersPageResult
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
      <div role="table" aria-label="Lista de clientes" className="text-sm">
        <div className="space-y-3 md:hidden">
          {allRows.map((c: CustomersPageResult["rows"][number]) => (
            <CustomerSummary
              key={c.id}
              customer={toCustomerListViewFromCustomerView(c)}
              variant="mobile-card"
            />
          ))}
        </div>
        <div className="hidden overflow-hidden rounded-lg border border-border bg-card md:block">
          <div className="grid grid-cols-[1.5fr_1.4fr_auto_auto_auto] items-center gap-3 border-b border-border-subtle px-4 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            <div>Cliente</div>
            <div>Email</div>
            <div className="text-right">Viagens</div>
            <div className="text-right">Última viagem</div>
            <div>Status</div>
          </div>
          {allRows.map((c: CustomersPageResult["rows"][number]) => (
            <CustomerSummary
              key={c.id}
              customer={toCustomerListViewFromCustomerView(c)}
              variant="list-row"
            />
          ))}
        </div>
      </div>
      {hasNextPage && (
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
