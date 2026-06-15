"use client"

import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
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
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto">
        <SheetHeader>
          <SheetTitle>
            {field ? `Editar: ${field.label?.trim() || TYPE_LABEL[field.type as FormFieldType] || "campo"}` : "Editar campo"}
          </SheetTitle>
        </SheetHeader>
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
      </SheetContent>
    </Sheet>
  )
}
