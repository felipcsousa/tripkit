"use client"

import { ResponsiveSurface } from "@/components/ui/responsive-surface"
import { FormBuilderFieldEditor, type FormBuilderFieldPatch } from "@/components/trips/form-builder-field-editor"
import { TYPE_LABEL, type FormFieldType } from "@/domains/trips"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"

export function FormBuilderEditSheet({
  field,
  open,
  onOpenChange,
  onPatch,
  onDone,
  onArchive,
}: {
  field: FormFieldRow | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onPatch: (patch: FormBuilderFieldPatch) => void
  onDone: () => void
  onArchive: () => void
}) {
  // Desktop uses an in-card expand-editor pattern; this edit sheet is
  // the mobile-only path. ResponsiveSurface renders it as a bottom
  // drawer on mobile/SSR — the IA this path needs.
  const title = field
    ? `Editar: ${field.label?.trim() || TYPE_LABEL[field.type as FormFieldType] || "campo"}`
    : "Editar campo"
  return (
    <ResponsiveSurface
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      contentClassName="max-h-[85vh] overflow-y-auto"
    >
      {field && (
        <div className="px-4 pt-2 pb-6">
          <FormBuilderFieldEditor
            field={field}
            onPatch={onPatch}
            onDone={() => { onDone(); onOpenChange(false) }}
            onArchive={onArchive}
          />
        </div>
      )}
    </ResponsiveSurface>
  )
}
