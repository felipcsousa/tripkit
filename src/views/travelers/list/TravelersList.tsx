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
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { useTravelersList } from "./use-travelers-list"
import {
  TRAVELERS_DIRECTORY_COLUMNS,
  TRAVELERS_DIRECTORY_GRID,
} from "./travelers-directory-columns"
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
      <DirectoryMobileStack>
        {allRows.map((c: CustomersPageResult["rows"][number]) => (
          <CustomerSummary
            key={c.id}
            customer={toCustomerListViewFromCustomerView(c)}
            variant="mobile-card"
          />
        ))}
      </DirectoryMobileStack>
      <div className="hidden md:block">
        <DirectoryTable aria-label="Lista de clientes">
          <DirectoryTableHeader
            columns={TRAVELERS_DIRECTORY_COLUMNS}
            gridClassName={TRAVELERS_DIRECTORY_GRID}
          />
          {allRows.map((c: CustomersPageResult["rows"][number]) => (
            <CustomerSummary
              key={c.id}
              customer={toCustomerListViewFromCustomerView(c)}
              variant="list-row"
            />
          ))}
        </DirectoryTable>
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
