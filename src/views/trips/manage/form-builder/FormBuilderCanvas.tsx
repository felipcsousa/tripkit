"use client"

import { FIXED_FIELDS } from "@/lib/fixed-fields"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"
import { FormBuilderFixedCard } from "@/components/trips/form-builder-fixed-card"
import { FormBuilderFieldCard } from "@/components/trips/form-builder-field-card"
import { FormBuilderAddZone } from "@/components/trips/form-builder-add-zone"
import { FormBuilderEmpty } from "@/components/trips/form-builder-empty"
import { FormBuilderArchivedSection } from "@/components/trips/form-builder-archived-section"
import { AutoSaveIndicator, type AutoSaveStatus } from "@/components/trips/auto-save-indicator"
import type { FormBuilderFieldPatch } from "@/components/trips/form-builder-field-editor"
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable"
import { useDroppable } from "@dnd-kit/core"

function FormBuilderDropZone({ id }: { id: string }) {
  const { isOver, setNodeRef } = useDroppable({ id })
  // Workstream D, issue #6: the previous `h-0.5` (2px) was effectively
  // invisible as a drag target. We bump the hit area to 12px (h-3) so
  // users can land their drag without pixel-hunting, and add a subtle
  // border + bg so the zone is also visually discoverable when hovered.
  return (
    <div
      ref={setNodeRef}
      data-testid={`drop-zone-${id}`}
      className={`min-h-3 rounded-md border border-dashed transition-colors duration-150 ${
        isOver ? "border-foreground/30 bg-muted" : "border-transparent"
      }`}
    />
  )
}

export function FormBuilderCanvas({
  active,
  archived,
  expandedFieldId,
  autoSaveStatus,
  autoSaveError,
  onCardClick,
  onPatch,
  onDone,
  onArchive,
  onReinstate,
  onAddClick,
}: {
  active: (FormFieldRow & { responseCount: number })[]
  archived: (FormFieldRow & { responseCount: number })[]
  expandedFieldId: string | null
  autoSaveStatus?: AutoSaveStatus
  autoSaveError?: string | null
  onCardClick: (id: string) => void
  onPatch: (id: string, patch: FormBuilderFieldPatch) => void
  onDone: () => void
  onArchive: (id: string) => void
  onReinstate: (id: string) => void
  onAddClick: () => void
}) {
  return (
    <div className="flex-1 px-4 py-6 md:px-8" data-testid="form-builder-canvas">
      <div className="mx-auto max-w-2xl space-y-3">
        <div className="flex items-center justify-between">
          <p className="font-display text-lg font-normal">Campos fixos</p>
          <AutoSaveIndicator status={autoSaveStatus ?? "idle"} error={autoSaveError ?? null} />
        </div>
        {FIXED_FIELDS.map((f, idx) => (
          <FormBuilderFixedCard key={f.id} field={f} />
        ))}

        <div className="border-t border-border-hairline my-6" />

        <p className="font-display text-lg font-normal">Campos personalizados</p>
        {active.length === 0 ? (
          <FormBuilderEmpty />
        ) : (
          <>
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
                    />
                    {idx === active.length - 1 && (
                      <FormBuilderDropZone id="drop-end" />
                    )}
                  </div>
                ))}
              </div>
            </SortableContext>
            <FormBuilderAddZone onClick={onAddClick} />
          </>
        )}

        <FormBuilderArchivedSection fields={archived} onReinstate={onReinstate} />
      </div>
    </div>
  )
}
