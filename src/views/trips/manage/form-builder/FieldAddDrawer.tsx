"use client"

import { ResponsiveSurface } from "@/components/ui/responsive-surface"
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
  // Desktop uses the inline `DesktopFieldRail`; this add sheet is the
  // mobile-only path. ResponsiveSurface renders it as a bottom drawer
  // on mobile/SSR — the IA this path needs.
  return (
    <ResponsiveSurface
      open={open}
      onOpenChange={onOpenChange}
      title="Adicionar campo"
      contentClassName="max-h-[85vh] overflow-y-auto p-0"
    >
      <FieldPalette
        onAdd={(type) => {
          onAdd(type)
          onOpenChange(false)
        }}
      />
    </ResponsiveSurface>
  )
}
