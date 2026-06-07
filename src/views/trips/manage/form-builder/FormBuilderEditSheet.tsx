"use client"

import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { FormBuilderFieldEditor, type FormBuilderFieldPatch } from "@/components/trips/form-builder-field-editor"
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
          <SheetTitle>Editar campo</SheetTitle>
        </SheetHeader>
        {field && (
          <div className="pt-4">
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
