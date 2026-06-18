"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { CurrencyInput } from "@/components/ui/currency-input"
import {
  statusLabel,
  LOSS_REASON_VALUES,
  CONTACT_METHOD_VALUES,
  lossReasonLabel,
  contactMethodLabel,
} from "@/domains/leads"

interface Props {
  targetStatus: string
  onCancel: () => void
  onSave: (metadata: Record<string, unknown>) => void | Promise<void>
  saving?: boolean
}

const LOSS_REASONS = LOSS_REASON_VALUES.map((v) => ({ value: v, label: lossReasonLabel(v) }))
const CONTACT_METHODS = CONTACT_METHOD_VALUES.map((v) => ({ value: v, label: contactMethodLabel(v) }))

export function StatusExpansionForm({ targetStatus, onCancel, onSave, saving }: Props) {
  const [submitting, setSubmitting] = useState(false)
  const [contactMethod, setContactMethod] = useState("")
  const [quotedValueCents, setQuotedValueCents] = useState(0)
  const [closedValueCents, setClosedValueCents] = useState(0)
  const [bookingConfirmed, setBookingConfirmed] = useState(false)
  const [lossReason, setLossReason] = useState("")
  const [notes, setNotes] = useState("")
  const [touched, setTouched] = useState(false)

  const isDisabled = (saving ?? false) || submitting

  const requiredMissing =
    (targetStatus === "won" && closedValueCents === 0) ||
    (targetStatus === "lost" && !lossReason)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setTouched(true)
    if (requiredMissing) return
    setSubmitting(true)
    const metadata: Record<string, unknown> = {}
    if (contactMethod) metadata.contact_method = contactMethod
    if (quotedValueCents > 0) metadata.quoted_value_cents = quotedValueCents
    if (closedValueCents > 0) metadata.closed_value_cents = closedValueCents
    if (targetStatus === "won") metadata.booking_confirmed = bookingConfirmed
    if (lossReason) metadata.loss_reason = lossReason
    if (notes.trim()) metadata.notes = notes.trim()
    try {
      await onSave(metadata)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-3 rounded-xl border border-border bg-background p-4"
    >
      <p className="text-sm font-semibold">Mudando para: {statusLabel(targetStatus)}</p>

      {targetStatus === "contacted" && (
        <Field label="Como você contatou?" htmlFor="cm">
          <select
            id="cm"
            disabled={isDisabled}
            className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm disabled:opacity-60"
            value={contactMethod}
            onChange={(e) => setContactMethod(e.target.value)}
          >
            <option value="">—</option>
            {CONTACT_METHODS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </Field>
      )}

      {targetStatus === "negotiating" && (
        <Field label="Valor orçado" htmlFor="qv">
          <CurrencyInput
            name="quoted_value_cents"
            value={quotedValueCents}
            onChange={setQuotedValueCents}
            disabled={isDisabled}
          />
        </Field>
      )}

      {targetStatus === "won" && (
        <>
          <Field label="Valor fechado" htmlFor="cv" required>
            <CurrencyInput
              name="closed_value_cents"
              value={closedValueCents}
              onChange={setClosedValueCents}
              disabled={isDisabled}
            />
          </Field>
          {touched && closedValueCents === 0 && (
            <p className="text-xs text-destructive">
              Informe o valor fechado para registrar a receita.
            </p>
          )}
          <div className="flex items-center gap-2">
            <input
              id="bc"
              type="checkbox"
              disabled={isDisabled}
              className="size-4 rounded border-input disabled:opacity-60"
              checked={bookingConfirmed}
              onChange={(e) => setBookingConfirmed(e.target.checked)}
            />
            <label htmlFor="bc" className="text-sm">
              Reserva confirmada
            </label>
          </div>
        </>
      )}

      {targetStatus === "lost" && (
        <Field label="Motivo da perda" htmlFor="lr" required>
          <select
            id="lr"
            aria-label="motivo"
            disabled={isDisabled}
            className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm disabled:opacity-60"
            value={lossReason}
            onChange={(e) => setLossReason(e.target.value)}
          >
            <option value="">—</option>
            {LOSS_REASONS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </Field>
      )}
      {targetStatus === "lost" && touched && !lossReason && (
        <p className="text-xs text-destructive">
          Selecione um motivo para registrar a perda.
        </p>
      )}

      <Field label="Notas (opcional)" htmlFor="nt">
        <textarea
          id="nt"
          rows={3}
          maxLength={2000}
          disabled={isDisabled}
          className="w-full rounded-lg border border-input bg-card p-3 text-sm disabled:opacity-60"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </Field>

      <div className="flex items-center justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={isDisabled}>
          Cancelar
        </Button>
        <Button type="submit" disabled={isDisabled}>
          {submitting ? "Salvando…" : "Salvar"}
        </Button>
      </div>
    </form>
  )
}

function Field({
  label,
  htmlFor,
  required,
  children,
}: {
  label: string
  htmlFor: string
  required?: boolean
  children: React.ReactNode
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="block text-xs font-medium text-foreground">
        {label} {required && <span className="text-destructive">*</span>}
      </label>
      <div className="mt-1">{children}</div>
    </div>
  )
}
