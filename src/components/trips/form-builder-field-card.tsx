"use client"

import { GripVertical } from "lucide-react"
import { useSortable } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { cn } from "@/lib/utils"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"
import { FormBuilderFieldEditor, type FormBuilderFieldPatch } from "./form-builder-field-editor"

const TYPE_LABEL: Record<string, string> = {
  short_text: "Resposta curta",
  long_text: "Parágrafo",
  email: "Email",
  phone: "Telefone",
  number: "Número",
  date: "Data",
  single_choice: "Escolha única",
  multi_choice: "Múltipla escolha",
}

const TYPE_INPUT: Record<string, "text" | "email" | "tel" | "number" | "date" | "textarea"> = {
  short_text: "text",
  long_text: "textarea",
  email: "email",
  phone: "tel",
  number: "number",
  date: "date",
  single_choice: "text",
  multi_choice: "text",
}

function PreviewInput({ field }: { field: FormFieldRow }) {
  const type = TYPE_INPUT[field.type] ?? "text"
  if (type === "textarea") {
    return <div className="h-16 w-full rounded-md border border-border bg-background" aria-hidden="true" />
  }
  return (
    <div
      className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-muted-foreground flex items-center"
      aria-hidden="true"
    >
      {field.placeholder || ""}
    </div>
  )
}

export function FormBuilderFieldCard({
  field,
  expanded,
  onClick,
  onPatch,
  onDone,
  onArchive,
  onMoveUp,
  onMoveDown,
}: {
  field: FormFieldRow & { responseCount?: number }
  expanded: boolean
  onClick: () => void
  onPatch: (patch: FormBuilderFieldPatch) => void
  onDone: () => void
  onArchive: () => void
  onMoveUp?: () => void
  onMoveDown?: () => void
}) {
  const sortable = useSortable({ id: field.id, disabled: expanded })

  const editorId = `editor-${field.id}`

  if (expanded) {
    return (
      <div
        data-testid="field-card-expanded"
        data-field-id={field.id}
        data-sort-order={field.sort_order}
        className="animate-in fade-in-0 slide-in-from-top-2 duration-200 rounded-xl border-2 border-primary bg-card p-5 shadow-sm"
      >
        <div className="flex items-start gap-2">
          <GripVertical className="mt-1 size-4 text-muted-foreground" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="truncate text-sm font-semibold">{field.label}</span>
              {field.is_required && (
                <span className="rounded bg-destructive/10 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-destructive">
                  Obrigatório
                </span>
              )}
              <span className="ml-auto rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                {TYPE_LABEL[field.type] ?? field.type}
              </span>
            </div>
            {field.help_text && (
              <p className="mt-1 text-xs text-muted-foreground">{field.help_text}</p>
            )}
            <PreviewInput field={field} />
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
        "group rounded-xl border border-border bg-card p-5 transition-colors hover:border-primary/40 cursor-pointer",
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
        if (onMoveUp && e.key === "ArrowUp" && e.altKey) {
          e.preventDefault()
          onMoveUp()
        }
        if (onMoveDown && e.key === "ArrowDown" && e.altKey) {
          e.preventDefault()
          onMoveDown()
        }
      }}
      {...sortable.listeners}
    >
      <div className="flex items-center gap-2">
        <GripVertical className="size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />
        <span className="truncate text-sm font-medium">{field.label}</span>
        {field.is_required && (
          <span className="rounded bg-destructive/10 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-destructive">
            Obrigatório
          </span>
        )}
        {field.responseCount !== undefined && field.responseCount > 0 && (
          <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium">
            {field.responseCount} resposta{field.responseCount === 1 ? "" : "s"}
          </span>
        )}
        <span className="ml-auto rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
          {TYPE_LABEL[field.type] ?? field.type}
        </span>
      </div>
      {field.help_text && (
        <p className="mt-1 text-xs text-muted-foreground">{field.help_text}</p>
      )}
      <div className="mt-3">
        <PreviewInput field={field} />
      </div>
    </div>
  )
  /* eslint-enable react-hooks/refs */
}

/**
 * @deprecated Backward-compatible shim for FormBuilderTab.
 * Remove when FormBuilderTab is migrated to FormBuilderFieldCard.
 */
export function FormFieldCard({
  field,
  onUp,
  onDown,
  onEdit,
  onArchive: onArchiveProp,
}: {
  field: FormFieldRow & { responseCount: number }
  onUp: () => void
  onDown: () => void
  onEdit: () => void
  onArchive: () => void
}) {
  return (
    <FormBuilderFieldCard
      field={field}
      expanded={false}
      onClick={onEdit}
      onPatch={() => {}}
      onDone={() => {}}
      onArchive={onArchiveProp}
      onMoveUp={onUp}
      onMoveDown={onDown}
    />
  )
}
