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
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="md:max-w-md md:left-1/2 md:-translate-x-1/2 md:bottom-auto md:top-1/2 md:-translate-y-1/2 md:rounded-2xl"
      >
        <SheetHeader>
          <SheetTitle>Registrar pagamento</SheetTitle>
          <SheetDescription>
            Confirme os dados abaixo para registrar esta parcela como paga.
          </SheetDescription>
        </SheetHeader>
        <div className="px-4 py-3">
          <p className="text-sm text-muted-foreground">
            O valor registrado será integral. Pagamentos parciais serão
            habilitados em uma próxima versão.
          </p>
          <dl className="mt-3 rounded-md border border-border bg-surface-secondary p-3 text-sm">
            <div className="flex items-center justify-between">
              <dt className="text-muted-foreground">Valor</dt>
              <dd className="font-mono font-semibold tabular-nums text-foreground">
                {formatBRLFromCents(amountCents)}
              </dd>
            </div>
            <div className="mt-1 flex items-center justify-between">
              <dt className="text-muted-foreground">Data</dt>
              <dd className="font-mono tabular-nums text-foreground">
                {formatDate(paidAt.slice(0, 10))}
              </dd>
            </div>
            <div className="mt-1 flex items-center justify-between">
              <dt className="text-muted-foreground">Método</dt>
              <dd className="text-foreground">{METHOD_LABELS[paidMethod]}</dd>
            </div>
          </dl>
        </div>
        <SheetFooter className="gap-2 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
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
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
