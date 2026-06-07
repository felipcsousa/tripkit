"use client"

import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { FormBuilderSidebar } from "./FormBuilderSidebar"
import type { FormFieldType } from "@/domains/trips"

export function FormBuilderAddDrawer({
  open,
  onOpenChange,
  onAdd,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onAdd: (type: FormFieldType) => void
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Adicionar campo</SheetTitle>
        </SheetHeader>
        <FormBuilderSidebar
          onAdd={(type) => {
            onAdd(type)
            onOpenChange(false)
          }}
        />
      </SheetContent>
    </Sheet>
  )
}
