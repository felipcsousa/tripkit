"use client"

import { Plus } from "lucide-react"

export function FormBuilderEmpty({ onAddClick }: { onAddClick?: () => void }) {
  return (
    <div
      data-testid="form-builder-empty"
      className="border-t border-border-hairline py-6"
    >
      <p className="text-sm font-medium">Sem campos personalizados</p>
      <p className="mt-1 text-xs text-muted-foreground">
        Os campos fixos (nome, email, telefone) já cobrem o básico. Use a barra
        lateral à direita para adicionar perguntas específicas desta viagem.
      </p>
      {onAddClick && (
        <button
          type="button"
          onClick={onAddClick}
          className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-foreground underline-offset-4 hover:underline md:hidden"
        >
          <Plus className="size-3.5" aria-hidden="true" /> Adicionar campo
        </button>
      )}
    </div>
  )
}
