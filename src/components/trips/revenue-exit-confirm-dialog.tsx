"use client"

import { Button } from "@/components/ui/button"
import {
  ResponsiveConfirm,
  ResponsiveConfirmFooter,
} from "@/components/ui/responsive-confirm"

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
 * leave "Ganho" while an active payment plan exists. Renders through
 * `ResponsiveConfirm` so the surface gets focus trap, escape handling,
 * backdrop, and ARIA wiring without the old Sheet-with-`!important`
 * desktop-center hack. Cancellations are irreversible for open
 * installments — the dialog passes `destructive` so the chrome
 * carries the destructive border, and the Confirm button uses the
 * `destructive-solid` variant per `docs/design.md` §5
 * ("`bg-destructive text-destructive-foreground` for confirmation
 * modals").
 */
export function RevenueExitConfirmDialog({ onCancel, onConfirm, saving }: Props) {
  return (
    <ResponsiveConfirm
      open
      destructive
      title="Confirmar saída de Ganho"
      description="Ao sair de Ganho, parcelas pendentes serão canceladas e o plano será arquivado. Pagamentos já registrados serão mantidos."
      showCloseButton={false}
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
      <ResponsiveConfirmFooter className="flex-row gap-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <Button
          variant="ghost"
          onClick={onCancel}
          disabled={saving}
          className="flex-1"
        >
          Cancelar
        </Button>
        <Button
          variant="destructive-solid"
          onClick={onConfirm}
          disabled={saving}
          className="flex-1"
        >
          {saving ? "Confirmando…" : "Confirmar"}
        </Button>
      </ResponsiveConfirmFooter>
    </ResponsiveConfirm>
  )
}
