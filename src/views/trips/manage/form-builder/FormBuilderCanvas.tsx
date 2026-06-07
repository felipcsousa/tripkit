"use client"

import { FIXED_FIELDS } from "@/lib/fixed-fields"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"
import { FormBuilderFixedCard } from "@/components/trips/form-builder-fixed-card"
import { FormBuilderFieldCard } from "@/components/trips/form-builder-field-card"
import { FormBuilderAddZone } from "@/components/trips/form-builder-add-zone"
import { FormBuilderEmpty } from "@/components/trips/form-builder-empty"
import { FormBuilderArchivedSection } from "@/components/trips/form-builder-archived-section"
import type { FormBuilderFieldPatch } from "@/components/trips/form-builder-field-editor"
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable"
import { useDroppable } from "@dnd-kit/core"

function FormBuilderDropZone({ id }: { id: string }) {
  const { isOver, setNodeRef } = useDroppable({ id })
  return (
    <div
      ref={setNodeRef}
      className={`h-0.5 rounded-full transition-colors duration-150 ${isOver ? "bg-primary" : "bg-transparent"}`}
    />
  )
}

export function FormBuilderCanvas({
  active,
  archived,
  expandedFieldId,
  onCardClick,
  onPatch,
  onDone,
  onArchive,
  onReinstate,
  onAddClick,
  onCardMoveUp,
  onCardMoveDown,
}: {
  active: (FormFieldRow & { responseCount: number })[]
  archived: (FormFieldRow & { responseCount: number })[]
  expandedFieldId: string | null
  onCardClick: (id: string) => void
  onPatch: (id: string, patch: FormBuilderFieldPatch) => void
  onDone: () => void
  onArchive: (id: string) => void
  onReinstate: (id: string) => void
  onAddClick: () => void
  onCardMoveUp: (id: string) => void
  onCardMoveDown: (id: string) => void
}) {
  return (
    <div className="flex-1 bg-dotted px-4 py-6 md:px-8" data-testid="form-builder-canvas">
      <div className="mx-auto max-w-2xl space-y-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Campos fixos (inclusos automaticamente)</p>
        {FIXED_FIELDS.map((f, idx) => (
          <FormBuilderFixedCard key={f.id} field={f} index={idx} />
        ))}

        <p className="mt-8 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Campos personalizados</p>
        {active.length === 0 ? (
          <FormBuilderEmpty />
        ) : (
          <SortableContext items={active.map((f) => f.id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-3">
              {active.map((field, idx) => (
                <div key={field.id}>
                  <FormBuilderDropZone id={`drop-${field.id}`} />
                  <FormBuilderFieldCard
                    field={field}
                    expanded={expandedFieldId === field.id}
                    onClick={() => onCardClick(field.id)}
                    onPatch={(patch) => onPatch(field.id, patch)}
                    onDone={onDone}
                    onArchive={() => onArchive(field.id)}
                    onMoveUp={() => onCardMoveUp(field.id)}
                    onMoveDown={() => onCardMoveDown(field.id)}
                  />
                  {idx === active.length - 1 && (
                    <FormBuilderDropZone id="drop-end" />
                  )}
                </div>
              ))}
            </div>
          </SortableContext>
        )}

        <FormBuilderAddZone onClick={onAddClick} />

        <FormBuilderArchivedSection fields={archived} onReinstate={onReinstate} />
      </div>
    </div>
  )
}
