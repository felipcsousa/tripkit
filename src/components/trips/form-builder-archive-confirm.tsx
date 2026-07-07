"use client"

import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"

interface Props {
  label: string
  responseCount: number
  onCancel: () => void
  onConfirm: () => void
}

/**
 * Confirmation dialog shown when the user tries to archive a form field
 * that already has responses. Mirrors the RevenueExitConfirmDialog pattern
 * (Sheet `side="bottom"` + desktop center overrides). The count is rendered
 * in `font-mono` per DESIGN.md §3 ("if it's a number, it's mono"). Fields
 * with `responseCount === 0` archive directly without this dialog — the
 * action is reversible and has no cost.
 */
export function ArchiveConfirm({ label, responseCount, onCancel, onConfirm }: Props) {
  return (
    <Sheet open onOpenChange={(open) => { if (!open) onCancel() }}>
      <SheetContent
        side="bottom"
        className="gap-0 md:max-w-md md:!start-1/2 md:!end-auto md:!bottom-auto md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-2xl border border-destructive/30 bg-background"
      >
        <SheetHeader className="p-5 pb-0">
          <SheetTitle>Arquivar &ldquo;{label}&rdquo;?</SheetTitle>
          <SheetDescription>
            Este campo tem <span className="font-mono">{responseCount}</span> resposta{responseCount === 1 ? "" : "s"}. Ele deixa de aparecer no formulário público, mas os dados existentes ficam. Você pode restaurar a qualquer momento.
          </SheetDescription>
        </SheetHeader>
        <SheetFooter className="mt-0 gap-2 px-5 pb-5 pt-4 md:flex-row">
          <Button variant="ghost" onClick={onCancel} className="flex-1">Cancelar</Button>
          <Button variant="destructive" onClick={onConfirm} className="flex-1">Arquivar</Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
