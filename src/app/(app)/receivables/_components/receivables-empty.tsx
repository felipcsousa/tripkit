"use client"

import { Wallet } from "lucide-react"
import { EmptyState } from "@/components/ui/empty-state"

type ReceivablesEmptyKind =
  | "no-work"
  | "queue-empty-with-panel"
  | "filtered-empty"

interface ReceivablesEmptyProps {
  kind: ReceivablesEmptyKind
}

export function ReceivablesEmpty({ kind }: ReceivablesEmptyProps) {
  if (kind === "queue-empty-with-panel") {
    return (
      <EmptyState
        icon={<Wallet className="size-4" />}
        title="Nenhuma parcela a cobrar agora."
        description="Há clientes confirmados sem cronograma — use Criar plano no alerta acima."
      />
    )
  }

  if (kind === "filtered-empty") {
    return (
      <EmptyState
        icon={<Wallet className="size-4" />}
        title="Nenhuma parcela para esta pessoa neste filtro."
        description="Tente outro período ou ajuste os critérios para ver outros recebíveis."
      />
    )
  }

  return (
    <EmptyState
      icon={<Wallet className="size-4" />}
      title="Nada a cobrar no momento."
      description="Quando houver parcelas em aberto ou clientes sem plano, eles aparecem aqui."
    />
  )
}
