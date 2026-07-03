"use client"

import { Plus } from "lucide-react"

export function FormBuilderAddZone({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      data-testid="add-zone"
      onClick={onClick}
      className="group mt-6 flex min-h-11 w-full items-center gap-3 rounded-xl border border-dashed border-border bg-surface-secondary px-4 py-4 text-left transition-all hover:border-foreground/30 hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="inline-flex size-8 items-center justify-center rounded-md border border-dashed border-border bg-background text-muted-foreground transition-colors group-hover:border-foreground/30 group-hover:text-foreground">
        <Plus className="size-4" />
      </span>
      <span className="flex flex-col">
        <span className="text-sm font-medium">Adicionar campo</span>
        <span className="text-xs text-muted-foreground">Escolha um tipo na barra lateral ou clique aqui para abrir.</span>
      </span>
    </button>
  )
}
