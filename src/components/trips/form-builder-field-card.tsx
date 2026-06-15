"use client"

import { GripVertical } from "lucide-react"
import { useSortable } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { cn } from "@/lib/utils"
import { TYPE_LABEL, type FormFieldType } from "@/domains/trips"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"
import { FormBuilderFieldEditor, type FormBuilderFieldPatch } from "./form-builder-field-editor"
import { RequiredIndicator } from "@/components/ui/required-indicator"

export function FormBuilderFieldCard({
  field,
  expanded,
  onClick,
  onPatch,
  onDone,
  onArchive,
}: {
  field: FormFieldRow & { responseCount?: number }
  expanded: boolean
  onClick: () => void
  onPatch: (patch: FormBuilderFieldPatch) => void
  onDone: () => void
  onArchive: () => void
}) {
  const sortable = useSortable({ id: field.id, disabled: expanded })

  const editorId = `editor-${field.id}`

  if (expanded) {
    return (
      <div
        data-testid="field-card-expanded"
        data-field-id={field.id}
        data-sort-order={field.sort_order}
        className="animate-in fade-in-0 slide-in-from-top-2 duration-200 rounded-xl border border-primary/50 bg-card p-5 shadow-sm"
      >
        <div className="flex items-start gap-2">
          <GripVertical className="mt-1 size-4 text-muted-foreground" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="truncate text-sm font-semibold">{field.label}</span>
              {field.is_required && <RequiredIndicator />}
            </div>
            {field.help_text && (
              <p className="mt-1 text-xs text-muted-foreground">{field.help_text}</p>
            )}
            <FormBuilderFieldEditor field={field} editorId={editorId} onPatch={onPatch} onDone={onDone} onArchive={onArchive} />
          </div>
        </div>
      </div>
    )
  }

  /* eslint-disable react-hooks/refs -- useSortable returns reactive state, not traditional refs;
     accessing transform, transition, isDragging, attributes, listeners during render is
     the correct @dnd-kit pattern per https://docs.dndkit.com/presets/sortable */
  return (
    <div
      ref={sortable.setNodeRef}
      style={{ transform: CSS.Transform.toString(sortable.transform), transition: sortable.transition }}
      data-testid="field-card-collapsed"
      data-field-id={field.id}
      data-sort-order={field.sort_order}
      data-sortable-id={field.id}
      data-dragging={sortable.isDragging || undefined}
      aria-expanded={expanded}
      aria-controls={editorId}
      className={cn(
        "group rounded-xl border border-border bg-card px-4 py-3.5 transition-colors hover:border-primary/40 cursor-pointer",
        sortable.isDragging && "opacity-50 rotate-1 scale-[1.02] shadow-lg"
      )}
      onClick={onClick}
      {...sortable.attributes}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          onClick()
        }
      }}
      {...sortable.listeners}
    >
      <div className="flex items-center gap-2">
        <GripVertical className="size-4 shrink-0 text-muted-foreground/60 transition-colors group-hover:text-muted-foreground" aria-hidden="true" />
        <span className="truncate text-sm font-medium">{field.label || "Sem rótulo"}</span>
        {field.is_required && <RequiredIndicator />}
        {field.responseCount !== undefined && field.responseCount > 0 && (
          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
            {field.responseCount} resposta{field.responseCount === 1 ? "" : "s"}
          </span>
        )}
        <span className="ml-auto shrink-0 rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground">
          {TYPE_LABEL[field.type as FormFieldType] ?? field.type}
        </span>
      </div>
      {field.help_text && (
        <p className="mt-1 text-xs text-muted-foreground">{field.help_text}</p>
      )}
    </div>
  )
  /* eslint-enable react-hooks/refs */
}
