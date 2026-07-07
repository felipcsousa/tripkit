"use client"

import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { FieldPalette } from "./FieldPalette"
import type { FormFieldType } from "@/domains/trips"

export function FieldAddDrawer({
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
      <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto p-0 gap-0">
        <SheetHeader className="border-b border-border-hairline">
          <SheetTitle>Adicionar campo</SheetTitle>
        </SheetHeader>
        <FieldPalette
          onAdd={(type) => {
            onAdd(type)
            onOpenChange(false)
          }}
        />
      </SheetContent>
    </Sheet>
  )
}
