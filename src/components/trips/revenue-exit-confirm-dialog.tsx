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
  /**
   * Parent unmount contract: the caller renders this dialog only while
   * `pendingExit` is set on the drawer state and unmounts it on either
   * of these callbacks. `onCancel` fires on Escape, backdrop, or the
   * explicit Cancel button; `onConfirm` is the Confirm button's
   * "go-ahead and archive" affordance. The dialog intentionally does
   * not own its `open` state — keeping that single-source-of-truth on
   * the drawer prevents a stale closed-state from racing a save in
   * flight.
   */
  onCancel: () => void
  onConfirm: () => void
  saving: boolean
}

/**
 * Confirmation dialog the lead drawer shows when the user tries to
 * leave "Ganho" while an active payment plan exists. Uses the shared
 * Sheet primitive (Base UI Dialog) so the dialog gets focus trap,
 * escape handling, backdrop, and ARIA wiring for free — the previous
 * plain `<div role="alertdialog">` rendered with no focus management
 * and no Escape close, which both accessibility and Test Review M12
 * flagged.
 */
export function RevenueExitConfirmDialog({ onCancel, onConfirm, saving }: Props) {
  return (
    <Sheet
      open
      // Escape / backdrop close while a save is in flight must not
      // call onCancel — it would unmount the dialog and the save
      // promise would resolve into a toast on a dead component. The
      // primary action and the explicit Cancel button both already
      // honor `saving`; this is the third close path closing the
      // gap.
      onOpenChange={(open) => {
        if (open) return
        if (saving) return
        onCancel()
      }}
    >
      <SheetContent
        side="bottom"
        className="gap-0 md:max-w-md md:!start-1/2 md:!end-auto md:!bottom-auto md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-2xl border border-destructive/30 bg-background"
      >
        <SheetHeader className="p-5 pb-0">
          <SheetTitle>Confirmar saída de Ganho</SheetTitle>
          <SheetDescription>
            Ao sair de Ganho, parcelas pendentes serão canceladas e o plano
            será arquivado. Pagamentos já registrados serão mantidos.
          </SheetDescription>
        </SheetHeader>
        <SheetFooter className="mt-0 md:flex-row gap-2 px-5 pb-5 pt-4">
          <Button
            variant="ghost"
            onClick={onCancel}
            disabled={saving}
            className="flex-1"
          >
            Cancelar
          </Button>
          <Button
            variant="destructive"
            onClick={onConfirm}
            disabled={saving}
            className="flex-1"
          >
            {saving ? "Confirmando…" : "Confirmar"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
