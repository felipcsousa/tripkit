import { FieldPalette } from "./FieldPalette"
import type { FormFieldType } from "@/domains/trips"

export function DesktopFieldRail({ onAdd }: { onAdd: (type: FormFieldType) => void }) {
  return (
    <aside
      data-testid="form-builder-sidebar"
      className="hidden md:sticky md:top-16 md:z-20 md:max-h-[100dvh] md:self-start md:block md:w-[300px] md:shrink-0 md:overflow-y-auto md:border-l md:border-border-hairline md:bg-background"
    >
      <div className="border-b border-border-hairline p-4">
        <p className="text-sm font-semibold">Adicionar campo</p>
        <p className="text-xs text-muted-foreground">Toque ou arraste para o canvas.</p>
      </div>
      <FieldPalette onAdd={onAdd} />
    </aside>
  )
}
