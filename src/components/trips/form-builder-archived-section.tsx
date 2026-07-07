"use client"

import { useId, useState } from "react"
import { Archive, ChevronDown, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"

export function FormBuilderArchivedSection({
  fields,
  onReinstate,
}: {
  fields: (FormFieldRow & { responseCount: number })[]
  onReinstate: (fieldId: string) => void
}) {
  const [open, setOpen] = useState(false)
  const listId = useId()

  if (fields.length === 0) return null

  return (
    <section className="mt-8 border-t border-border-hairline pt-6">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 py-2 text-left text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-expanded={open}
        aria-controls={listId}
      >
        <span className="flex items-center gap-2">
          <Archive className="size-3.5" aria-hidden="true" /> Arquivados <span className="font-mono">({fields.length})</span>
        </span>
        <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden="true" />
      </button>
      <ul id={listId} className="divide-y divide-border-hairline" hidden={!open}>
        {fields.map((f) => (
          <li key={f.id} className="flex items-center justify-between py-2.5 text-sm">
            <div className="flex items-center gap-2">
              <span className="font-medium">{f.label}</span>
              <span className="font-mono text-xs text-muted-foreground">
                {f.responseCount} resposta{f.responseCount === 1 ? "" : "s"}
              </span>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onReinstate(f.id)}>
              <RotateCcw className="size-3.5" aria-hidden="true" /> Restaurar
            </Button>
          </li>
        ))}
      </ul>
    </section>
  )
}
