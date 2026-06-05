"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Plus, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { FormFieldCard } from "@/components/trips/form-builder-field-card"
import { AddFieldSheet } from "@/components/trips/form-builder-add-sheet"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"
import {
  archiveFormFieldAction, reinstateFormFieldAction, reorderFormFieldsAction,
} from "@/domains/trips/actions"

interface Props {
  tripId: string
  fields: (FormFieldRow & { responseCount: number })[]
}

export function FormBuilderTab({ tripId, fields }: Props) {
  const router = useRouter()
  const [addOpen, setAddOpen] = useState(false)
  const active = fields.filter((f) => !f.deleted_at)
  const archived = fields.filter((f) => f.deleted_at)

  const move = async (id: string, dir: -1 | 1) => {
    const idx = active.findIndex((f) => f.id === id)
    if (idx < 0) return
    const newIdx = idx + dir
    if (newIdx < 0 || newIdx >= active.length) return
    const next = [...active]
    const [item] = next.splice(idx, 1)
    next.splice(newIdx, 0, item)
    await reorderFormFieldsAction(tripId, next.map((f) => f.id))
    router.refresh()
  }

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-dashed border-border bg-card/50 p-4 text-sm text-muted-foreground">
        Os 5 campos fixos (nome, email, telefone, quantidade, observações) já aparecem no formulário público.
      </div>

      <div className="space-y-3">
        {active.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border bg-card/50 p-6 text-center text-sm text-muted-foreground">
            Nenhum campo customizado. Os 5 fixos já estão ativos.
          </div>
        ) : (
          active.map((field) => (
            <FormFieldCard
              key={field.id}
              field={field}
              onUp={() => move(field.id, -1)}
              onDown={() => move(field.id, 1)}
              onEdit={() => { }}
              onArchive={async () => { await archiveFormFieldAction(tripId, field.id); router.refresh() }}
            />
          ))
        )}
      </div>

      <div className="sticky bottom-0 -mx-4 border-t border-border bg-background/95 px-4 py-3 backdrop-blur md:mx-0 md:px-0">
        <Sheet open={addOpen} onOpenChange={setAddOpen}>
          <SheetTrigger
            render={<Button><Plus /> Adicionar campo</Button>}
          />
          <SheetContent side="right" className="w-full sm:max-w-lg">
            <SheetHeader>
              <SheetTitle>Adicionar campo</SheetTitle>
            </SheetHeader>
            <AddFieldSheet
              tripId={tripId}
              nextSortOrder={active.length}
              onDone={() => { setAddOpen(false); router.refresh() }}
            />
          </SheetContent>
        </Sheet>
      </div>

      {archived.length > 0 && (
        <details className="rounded-lg border border-border bg-card/50 p-4">
          <summary className="cursor-pointer text-sm font-medium">Campos arquivados ({archived.length})</summary>
          <div className="mt-3 space-y-2">
            {archived.map((field) => (
              <div key={field.id} className="flex items-center justify-between rounded-md border border-dashed border-border bg-background p-3 text-sm">
                <div>
                  <span className="font-medium">{field.label}</span>
                  <span className="ml-2 text-xs text-muted-foreground">{field.responseCount} resposta{field.responseCount === 1 ? "" : "s"}</span>
                </div>
                <Button variant="ghost" size="sm"
                  onClick={async () => { await reinstateFormFieldAction(tripId, field.id); router.refresh() }}>
                  <RotateCcw className="size-3.5" /> Restaurar
                </Button>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  )
}
