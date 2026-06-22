"use client"

import { Wallet } from "lucide-react"
import { EmptyState } from "@/components/ui/empty-state"

type ReceivablesEmptyKind = "no-data" | "no-results"

interface ReceivablesEmptyProps {
  kind: ReceivablesEmptyKind
  onClearFilters?: () => void
}

export function ReceivablesEmpty({ kind, onClearFilters }: ReceivablesEmptyProps) {
  if (kind === "no-data") {
    return (
      <EmptyState
        icon={<Wallet className="size-4" />}
        title="Você ainda não tem recebíveis."
        description="Quando um lead for marcado como ganho, o plano de pagamento aparece aqui."
      />
    )
  }

  return (
    <EmptyState
      icon={<Wallet className="size-4" />}
      title="Nenhum resultado para os filtros."
      description="Ajuste os filtros para ver mais recebíveis."
      action={
        onClearFilters ? (
          <button
            type="button"
            onClick={onClearFilters}
            className="min-h-11 rounded-md border border-border bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
          >
            Limpar filtros
          </button>
        ) : null
      }
    />
  )
}
