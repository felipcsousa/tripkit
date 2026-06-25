"use client"

import { SearchX, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"

type CustomerEmptyKind = "no-data" | "no-search-results"

interface CustomerListEmptyProps {
  kind: CustomerEmptyKind
  searchTerm?: string
  onClearSearch?: () => void
}

export function CustomerListEmpty({
  kind,
  searchTerm,
  onClearSearch,
}: CustomerListEmptyProps) {
  if (kind === "no-data") {
    return (
      <EmptyState
        icon={<Users className="size-4" />}
        title="Você ainda não tem clientes."
        description="Quando alguém se interessar em uma viagem ou for adicionado manualmente, aparece aqui."
      />
    )
  }

  return (
    <EmptyState
      icon={<SearchX className="size-4" />}
      title={`Nenhum resultado para "${searchTerm ?? ""}".`}
      description="Verifique a grafia ou use o e-mail completo."
      action={
        onClearSearch ? (
          <Button variant="outline" onClick={onClearSearch}>
            Limpar busca
          </Button>
        ) : null
      }
    />
  )
}
