"use client"

import { ChevronUp, ChevronDown, Archive, Pencil } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"

interface Props {
  field: FormFieldRow & { responseCount: number }
  onUp: () => void
  onDown: () => void
  onEdit: () => void
  onArchive: () => void
}

const typeLabel: Record<string, string> = {
  short_text: "Texto curto", long_text: "Texto longo", email: "Email",
  phone: "Telefone", number: "Número", date: "Data",
  single_choice: "Escolha única", multi_choice: "Múltipla escolha",
}

export function FormFieldCard({ field, onUp, onDown, onEdit, onArchive }: Props) {
  return (
    <div className="flex items-center gap-2 rounded-md border border-border bg-card p-3">
      <div className="flex flex-col">
        <Button variant="ghost" size="icon" className="size-6" onClick={onUp} aria-label="Mover para cima">
          <ChevronUp className="size-3.5" />
        </Button>
        <Button variant="ghost" size="icon" className="size-6" onClick={onDown} aria-label="Mover para baixo">
          <ChevronDown className="size-3.5" />
        </Button>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate text-sm font-medium">{field.label}</span>
          {field.is_required && (
            <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium uppercase">Obrigatório</span>
          )}
          {field.responseCount > 0 && (
            <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium">
              {field.responseCount} resposta{field.responseCount === 1 ? "" : "s"}
            </span>
          )}
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {typeLabel[field.type] ?? field.type}
          {field.options ? ` · ${field.options.length} opções` : ""}
        </p>
      </div>
      <Button variant="ghost" size="icon" onClick={onEdit} aria-label="Editar">
        <Pencil className="size-3.5" />
      </Button>
      <Button variant="ghost" size="icon" onClick={onArchive} aria-label="Arquivar">
        <Archive className="size-3.5" />
      </Button>
    </div>
  )
}
