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
      <SheetContent
        side="right"
        className="w-[300px] sm:max-w-sm p-0 gap-0"
      >
        <SheetHeader className="border-b border-border-hairline">
          <SheetTitle className="text-base font-medium">Adicionar campo</SheetTitle>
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
