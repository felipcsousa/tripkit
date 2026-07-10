"use client"

import { Button } from "@/components/ui/button"
import {
  ResponsiveConfirm,
  ResponsiveConfirmBody,
  ResponsiveConfirmFooter,
} from "@/components/ui/responsive-confirm"
import { formatBRLFromCents, formatDate } from "@/lib/format"
import type { Database } from "@/integrations/supabase/types"

interface MarkAsPaidDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
  isSubmitting?: boolean
  amountCents: number
  paidAt: string
  paidMethod: Database["public"]["Enums"]["payment_method"]
}

const METHOD_LABELS: Record<
  Database["public"]["Enums"]["payment_method"],
  string
> = {
  pix: "Pix",
  credit_card: "Cartão de crédito",
  boleto: "Boleto",
  transfer: "Transferência",
  cash: "Dinheiro",
  other: "Outro",
}

export function MarkAsPaidDialog({
  open,
  onOpenChange,
  onConfirm,
  isSubmitting,
  amountCents,
  paidAt,
  paidMethod,
}: MarkAsPaidDialogProps) {
  return (
    <ResponsiveConfirm
      open={open}
      onOpenChange={onOpenChange}
      title="Registrar pagamento"
      description="Confirme os dados fixos abaixo para registrar esta parcela como paga."
      showCloseButton
    >
      <ResponsiveConfirmBody>
        <p className="text-sm text-muted-foreground">
          Nesta versão o registro é valor integral, data de hoje e o método
          do plano. Pagamentos parciais, outros métodos e data retroativa
          chegam em uma próxima versão.
        </p>
        <dl className="mt-3 rounded-md border border-border bg-surface-secondary p-3 text-sm">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">Valor (integral)</dt>
            <dd className="font-mono font-semibold tabular-nums text-foreground">
              {formatBRLFromCents(amountCents)}
            </dd>
          </div>
          <div className="mt-1 flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">Data (hoje · fixo)</dt>
            <dd className="font-mono tabular-nums text-foreground">
              {formatDate(paidAt.slice(0, 10))}
            </dd>
          </div>
          <div className="mt-1 flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">Método (fixo)</dt>
            <dd className="text-foreground">{METHOD_LABELS[paidMethod]}</dd>
          </div>
        </dl>
      </ResponsiveConfirmBody>
      <ResponsiveConfirmFooter className="flex-row gap-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <Button
          variant="ghost"
          onClick={() => onOpenChange(false)}
          disabled={isSubmitting}
          className="flex-1"
        >
          Cancelar
        </Button>
        <Button onClick={onConfirm} disabled={isSubmitting} className="flex-1">
          Registrar pagamento
        </Button>
      </ResponsiveConfirmFooter>
    </ResponsiveConfirm>
  )
}
