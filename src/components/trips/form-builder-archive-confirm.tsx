"use client"

import { Button } from "@/components/ui/button"
import {
  ResponsiveConfirm,
  ResponsiveConfirmFooter,
} from "@/components/ui/responsive-confirm"

interface Props {
  label: string
  responseCount: number
  onCancel: () => void
  onConfirm: () => void
}

/**
 * Confirmation dialog shown when the user tries to archive a form field
 * that already has responses. Renders through `ResponsiveConfirm`
 * (without `destructive` — the copy says "Você pode restaurar a
 * qualquer momento", so the action is reversible) and uses the dark
 * button variant on the Arquivar CTA per `docs/design.md` §2 One
 * Voice Rule (destructive red is reserved for delete-class actions).
 * The count is rendered in `font-mono` per DESIGN.md §3 ("if it's a
 * number, it's mono"). Fields with `responseCount === 0` archive
 * directly without this dialog — the action is reversible and has no
 * cost.
 */
export function ArchiveConfirm({ label, responseCount, onCancel, onConfirm }: Props) {
  const response = (
    <span className="font-mono">
      {responseCount}
    </span>
  )
  return (
    <ResponsiveConfirm
      open
      title={`Arquivar "${label}"?`}
      description={
        <>
          Este campo tem {response} resposta{responseCount === 1 ? "" : "s"}. Ele
          deixa de aparecer no formulário público, mas os dados existentes
          ficam. Você pode restaurar a qualquer momento.
        </>
      }
      showCloseButton={false}
      onOpenChange={(open) => {
        if (!open) onCancel()
      }}
    >
      <ResponsiveConfirmFooter className="flex-row gap-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <Button
          variant="ghost"
          onClick={onCancel}
          className="flex-1"
        >
          Cancelar
        </Button>
        <Button
          variant="dark"
          onClick={onConfirm}
          className="flex-1"
        >
          Arquivar
        </Button>
      </ResponsiveConfirmFooter>
    </ResponsiveConfirm>
  )
}
