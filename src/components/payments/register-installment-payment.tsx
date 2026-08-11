"use client"

import * as React from "react"
import { useState, useTransition } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/input"
import {
  ResponsiveConfirm,
  ResponsiveConfirmBody,
  ResponsiveConfirmFooter,
} from "@/components/ui/responsive-confirm"
import { isActionError } from "@/domains/_shared/action-result"
import type { PaymentMethod } from "@/domains/payments"
import { payInstallment, unmarkInstallmentAsPaidAction } from "@/domains/payments/actions"
import { showError, showSuccess } from "@/lib/feedback"
import { formatBRLFromCents, formatDate } from "@/lib/format"

const METHOD_LABELS: Record<PaymentMethod, string> = {
  pix: "Pix",
  credit_card: "Cartão de crédito",
  boleto: "Boleto",
  transfer: "Transferência",
  cash: "Dinheiro",
  other: "Outro",
}

export interface PaymentConfirmationView {
  installmentId: string
  position: number
  amountCents: number
  dueDate: string
  paidMethod: PaymentMethod
  travelerName: string
  tripName: string
}

export interface RegisterInstallmentPaymentProps extends PaymentConfirmationView {
  trigger: (open: () => void) => React.ReactNode
  onRegistered: () => void | Promise<void>
}

export function RegisterInstallmentPayment({
  installmentId,
  position,
  amountCents,
  dueDate,
  paidMethod,
  travelerName,
  tripName,
  trigger,
  onRegistered,
}: RegisterInstallmentPaymentProps) {
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()

  function handleConfirm() {
    startTransition(async () => {
      let result: Awaited<ReturnType<typeof payInstallment>>
      try {
        result = await payInstallment({ installmentId, paidMethod })
      } catch {
        showError("Não foi possível registrar o pagamento.")
        return
      }

      if (isActionError(result)) {
        showError(result.error)
        return
      }

      showSuccess("Pagamento registrado.")
      setOpen(false)
      await onRegistered()
    })
  }

  return (
    <>
      {trigger(() => setOpen(true))}
      <ResponsiveConfirm
        open={open}
        onOpenChange={setOpen}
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
            <Detail label="Viajante" value={travelerName} />
            <Detail label="Viagem" value={tripName} />
            <Detail
              label="Parcela"
              value={String(position).padStart(2, "0")}
              mono
            />
            <Detail
              label="Valor (integral)"
              value={formatBRLFromCents(amountCents)}
              mono
            />
            <Detail label="Vencimento" value={formatDate(dueDate)} mono />
            <Detail
              label="Data (hoje · fixo)"
              value={formatDate(new Date().toISOString().slice(0, 10))}
              mono
            />
            <Detail label="Método (fixo)" value={METHOD_LABELS[paidMethod]} />
          </dl>
        </ResponsiveConfirmBody>
        <ResponsiveConfirmFooter className="flex-row gap-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <Button
            variant="ghost"
            onClick={() => setOpen(false)}
            disabled={isPending}
            className="flex-1"
          >
            Cancelar
          </Button>
          <Button onClick={handleConfirm} disabled={isPending} className="flex-1">
            Confirmar pagamento
          </Button>
        </ResponsiveConfirmFooter>
      </ResponsiveConfirm>
    </>
  )
}

function Detail({
  label,
  value,
  mono = false,
}: {
  label: string
  value: string
  mono?: boolean
}) {
  return (
    <div className="mt-1 flex items-center justify-between gap-3 first:mt-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd
        className={
          mono
            ? "font-mono font-semibold tabular-nums text-foreground"
            : "text-right text-foreground"
        }
      >
        {value}
      </dd>
    </div>
  )
}

export interface UnmarkInstallmentPaymentProps extends PaymentConfirmationView {
  trigger: (open: () => void) => React.ReactNode
  onUnmarked: () => void | Promise<void>
}

/**
 * Cycle 3 — T27: reversal flow for a paid installment.
 *
 * Mirrors `RegisterInstallmentPayment`'s render-prop + confirm
 * surface, but the confirm body carries a required-textarea for the
 * motivo (the audit-row reason). The schema/service action enforces
 * the non-empty reason after the form is submitted; the UI disables
 * the confirm button until a non-whitespace value is present so the
 * user gets immediate feedback.
 *
 * The action's localized error (the `<STATIC_ERRORS.unmark_*>` family)
 * is rendered via the canonical `showError` channel. The action throws
 * on infrastructure failures (handler returns a RAW error) — the
 * component catches and surfaces the standard fallback toast.
 */
export function UnmarkInstallmentPayment({
  installmentId,
  position,
  amountCents,
  dueDate,
  paidMethod,
  travelerName,
  tripName,
  trigger,
  onUnmarked,
}: UnmarkInstallmentPaymentProps) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState("")
  const [isPending, startTransition] = useTransition()

  const trimmedReason = reason.trim()
  const canConfirm = trimmedReason.length > 0

  function handleConfirm() {
    startTransition(async () => {
      let result: Awaited<ReturnType<typeof unmarkInstallmentAsPaidAction>>
      try {
        result = await unmarkInstallmentAsPaidAction({
          installmentId,
          reason: trimmedReason,
        })
      } catch {
        showError("Não foi possível estornar o pagamento.")
        return
      }

      if (isActionError(result)) {
        showError(result.error)
        return
      }

      try {
        await onUnmarked()
      } catch {
        showError("Não foi possível atualizar a lista após o estorno.")
        return
      }
      showSuccess("Pagamento estornado.")
      setOpen(false)
      setReason("")
    })
  }

  return (
    <>
      {trigger(() => setOpen(true))}
      <ResponsiveConfirm
        open={open}
        onOpenChange={setOpen}
        title="Estornar pagamento"
        description="Informe o motivo do estorno. O registro é desfeito e a parcela volta a ficar pendente."
        showCloseButton
      >
        <ResponsiveConfirmBody>
          <p className="text-sm text-muted-foreground">
            Use este estorno quando a parcela foi marcada como paga por engano.
            O estorno desfaz o pagamento e registra quem o solicitou e por quê.
          </p>
          <dl className="mt-3 rounded-md border border-border bg-surface-secondary p-3 text-sm">
            <Detail label="Viajante" value={travelerName} />
            <Detail label="Viagem" value={tripName} />
            <Detail
              label="Parcela"
              value={String(position).padStart(2, "0")}
              mono
            />
            <Detail
              label="Valor"
              value={formatBRLFromCents(amountCents)}
              mono
            />
            <Detail label="Vencimento" value={formatDate(dueDate)} mono />
            <Detail label="Pago via" value={METHOD_LABELS[paidMethod]} />
          </dl>
          <div className="mt-3">
            <label
              htmlFor="unmark-reason"
              className="text-sm font-medium text-foreground"
            >
              Motivo
            </label>
            <Textarea
              id="unmark-reason"
              data-testid="unmark-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Ex.: duplicidade no lançamento."
              maxLength={2000}
              disabled={isPending}
              className="mt-1 min-h-20"
            />
          </div>
        </ResponsiveConfirmBody>
        <ResponsiveConfirmFooter className="flex-row gap-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <Button
            variant="ghost"
            onClick={() => setOpen(false)}
            disabled={isPending}
            className="flex-1"
          >
            Cancelar
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={isPending || !canConfirm}
            className="flex-1"
          >
            Estornar pagamento
          </Button>
        </ResponsiveConfirmFooter>
      </ResponsiveConfirm>
    </>
  )
}
