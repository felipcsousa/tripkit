"use client"

import { Plus } from "lucide-react"

export function FormBuilderAddZone({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      data-testid="add-zone"
      onClick={onClick}
      className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/20 px-4 py-6 text-sm font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:bg-muted/40 hover:text-foreground"
    >
      <Plus className="size-4" /> Adicionar campo
    </button>
  )
}
