"use client"

import { useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { CurrencyInput } from "@/components/ui/currency-input"
import { Input, Textarea } from "@/components/ui/input"
import { fmtBRL } from "@/lib/brl"
import { APP_TIME_ZONE, formatLocalDate, parseLocalISODate, addDays } from "@/lib/format"
import { cn } from "@/lib/utils"
import {
  generateInstallments,
  makePaymentPlanFormFieldsSchema,
  type PaymentMethod,
  type PaymentPlanFormFieldsInput,
  type GeneratedInstallment,
  type PriorDepositPaid,
} from "@/domains/payments"

const PAYMENT_METHODS = [
  { value: "pix", label: "Pix" },
  { value: "credit_card", label: "Cartão de crédito" },
  { value: "boleto", label: "Boleto" },
  { value: "transfer", label: "Transferência" },
  { value: "cash", label: "Dinheiro" },
  { value: "other", label: "Outro" },
] as const satisfies readonly { value: PaymentMethod; label: string }[]

interface PaymentPlanFormProps {
  totalCents: number
  onSubmit: (payload: PaymentPlanFormFieldsInput) => void | Promise<void>
  onCancel?: () => void
  submitLabel?: string
  isSubmitting?: boolean
  /**
   * `standalone` — bordered card (legacy embed).
   * `surface` — flat denser layout for PlanCreationSurface (no nested card).
   */
  layout?: "standalone" | "surface"
  /** When true, parent shows the locked total (e.g. surface header). */
  hideLockedTotal?: boolean
  /** When true, parent owns Cancel/Submit (form id for external submit). */
  hideFooter?: boolean
  formId?: string
}

function renderDueDate(d: Date): string {
  // Cycle 1 — T9 review: spell the installment dueDate in São Paulo
  // civil time. A 22:00 BRT operator would otherwise see tomorrow
  // (UTC) in the preview and write a misleading schedule. The same
  // helper is used by the view-overdue SQL guard and the
  // applyPaymentPlanCrossFieldRules Zod check.
  return formatLocalDate(d, APP_TIME_ZONE)
}

interface FormState {
  depositCents: number
  installmentCount: number
  firstDueDate: string
  paymentMethod: PaymentMethod
  notes: string
  // Cycle 1 — T7: the "Já recebi a entrada" toggle. When `priorDepositPaidToggle`
  // is true the form's Entrada input becomes a readonly line item and the
  // preview marks position 1 as Pago. The other `priorDeposit*` fields
  // feed the sub-form (paidAt, paidMethod, optional receiptUrl, optional
  // notes).
  priorDepositPaidToggle: boolean
  priorDepositPaidAt: string
  priorDepositPaidMethod: PaymentMethod
  priorDepositReceiptUrl: string
  priorDepositNotes: string
}

const INITIAL_STATE: FormState = {
  depositCents: 0,
  installmentCount: 1,
  // Cycle 1 — T9: default to tomorrow so the new `min=amanhã` guard
  // (toggle OFF) and the new `firstDueDate` form-state default agree.
  // The schema's strict calendar check rejects impossible dates, so the
  // "tomorrow" default is always valid.
  firstDueDate: formatLocalDate(addDays(new Date(), 1)),
  paymentMethod: "pix",
  notes: "",
  priorDepositPaidToggle: false,
  // Default paidAt to today so the most common workflow ("the operator
  // already collected the deposit yesterday or this morning") is one
  // click away. The schema's "paidAt <= today" guard will reject future
  // dates, so this default is always valid.
  priorDepositPaidAt: formatLocalDate(new Date()),
  priorDepositPaidMethod: "pix",
  priorDepositReceiptUrl: "",
  priorDepositNotes: "",
}

const VALUE_LOCKED_HELPER =
  "Para alterar, volte o lead para negociação e marque como ganho de novo."

function buildPriorDepositPaid(state: FormState): PriorDepositPaid | undefined {
  if (!state.priorDepositPaidToggle) return undefined
  const out: PriorDepositPaid = {
    paidAt: state.priorDepositPaidAt,
    paidMethod: state.priorDepositPaidMethod,
  }
  const receipt = state.priorDepositReceiptUrl.trim()
  if (receipt) out.receiptUrl = receipt
  const notes = state.priorDepositNotes.trim()
  if (notes) out.notes = notes
  return out
}

export function PaymentPlanForm({
  totalCents,
  onSubmit,
  onCancel,
  submitLabel = "Criar plano",
  isSubmitting = false,
  layout = "standalone",
  hideLockedTotal = false,
  hideFooter = false,
  formId,
}: PaymentPlanFormProps) {
  const [form, setForm] = useState<FormState>(INITIAL_STATE)
  const isSurface = layout === "surface"

  const priorDepositPaid = buildPriorDepositPaid(form)
  const schema = useMemo(() => makePaymentPlanFormFieldsSchema(totalCents), [totalCents])
  const parsed = useMemo(
    () =>
      schema.safeParse({
        depositCents: form.depositCents,
        installmentCount: form.installmentCount,
        firstDueDate: form.firstDueDate,
        paymentMethod: form.paymentMethod,
        notes: form.notes || undefined,
        priorDepositPaid,
      }),
    [schema, form, priorDepositPaid]
  )
  const formError = parsed.success ? null : parsed.error.issues[0]?.message ?? null

  const { installments, previewErrorMessage } = useMemo(() => {
    if (!parsed.success)
      return { installments: [] as GeneratedInstallment[], previewErrorMessage: null }
    try {
      const parsedFirstDueDate = parseLocalISODate(form.firstDueDate)
      if (!parsedFirstDueDate) {
        throw new Error("Data do primeiro vencimento inválida.")
      }
      const list = generateInstallments({
        totalCents,
        depositCents: form.depositCents,
        installmentCount: form.installmentCount,
        firstDueDate: parsedFirstDueDate,
        today: new Date(),
        ...(priorDepositPaid && {
          priorDepositPaid: {
            // Mirror the schema's noon-UTC anchor so the generated
            // installment carries the right timezone-anchored value.
            paidAt: parseLocalISODate(priorDepositPaid.paidAt) ?? new Date(),
            paidMethod: priorDepositPaid.paidMethod,
            paidAmountCents: form.depositCents,
            ...(priorDepositPaid.receiptUrl && {
              receiptUrl: priorDepositPaid.receiptUrl,
            }),
            ...(priorDepositPaid.notes && {
              notes: priorDepositPaid.notes,
            }),
          },
        }),
      })
      return { installments: list, previewErrorMessage: null as string | null }
    } catch (e) {
      const message =
        e instanceof Error ? e.message : "Não foi possível gerar a prévia."
      return { installments: [] as GeneratedInstallment[], previewErrorMessage: message }
    }
  }, [parsed.success, form.depositCents, form.installmentCount, form.firstDueDate, totalCents, priorDepositPaid])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!parsed.success) return
    const payload: PaymentPlanFormFieldsInput = {
      depositCents: form.depositCents,
      installmentCount: form.installmentCount,
      firstDueDate: form.firstDueDate,
      paymentMethod: form.paymentMethod,
    }
    if (form.notes.trim()) payload.notes = form.notes.trim()
    if (priorDepositPaid) payload.priorDepositPaid = priorDepositPaid
    await onSubmit(payload)
  }

  // The firstDueDate label flips when the toggle is on so the operator
  // understands the due date is AFTER the deposit, not the first
  // installment of the trailing schedule.
  const firstDueDateLabel = form.priorDepositPaidToggle
    ? "1º vencimento (após entrada)"
    : "1º vencimento"
  const depositInputDisabled = isSubmitting || form.priorDepositPaidToggle

  return (
    <form
      id={formId}
      onSubmit={handleSubmit}
      className={cn(
        isSurface
          ? "space-y-3"
          : "space-y-4 rounded-xl border border-border bg-background p-4",
      )}
    >
      {!hideLockedTotal ? (
        <div>
          <p className="text-sm font-medium text-muted-foreground">
            Valor fechado
          </p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-foreground">
            R$ {fmtBRL(totalCents)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">{VALUE_LOCKED_HELPER}</p>
        </div>
      ) : null}

      {/* Cycle 1 — T7: "Já recebi a entrada" toggle. Uses a checkbox
          for accessibility (label-click → focus, Enter → toggle). */}
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium text-foreground md:min-h-10">
        <input
          type="checkbox"
          checked={form.priorDepositPaidToggle}
          onChange={(e) =>
            setForm((f) => ({
              ...f,
              priorDepositPaidToggle: e.target.checked,
            }))
          }
          disabled={isSubmitting}
          aria-label="Já recebi a entrada"
          className="size-5 rounded border-input text-primary focus-visible:ring-2 focus-visible:ring-ring"
        />
        <span>Já recebi a entrada</span>
      </label>

      {/* Primary decisions: money structure in a 2-col grid on sm+ */}
      <div
        className={cn(
          "grid gap-3",
          isSurface ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1",
        )}
      >
        {form.priorDepositPaidToggle ? (
          // Readonly line item: shows the deposit amount + paidAt +
          // paidMethod so the operator sees the deposit context
          // without editing it. The aria-label keeps the existing
          // `getByLabelText(/deposit_cents/i)` test contract.
          <Field label="Entrada" htmlFor="deposit_cents">
            <Input
              id="deposit_cents"
              name="deposit_cents"
              readOnly
              disabled={depositInputDisabled}
              aria-label="deposit_cents"
              className="min-h-11 cursor-not-allowed bg-surface-secondary text-muted-foreground md:min-h-10"
              value={
                form.depositCents > 0
                  ? `Entrada: R$ ${fmtBRL(form.depositCents)} · recebida em ${
                      form.priorDepositPaidAt
                        ? formatLocalDate(
                            parseLocalISODate(form.priorDepositPaidAt) ?? new Date(),
                          )
                        : "—"
                    } via ${
                      PAYMENT_METHODS.find(
                        (m) => m.value === form.priorDepositPaidMethod,
                      )?.label ?? form.priorDepositPaidMethod
                    }`
                  : "Defina o valor da entrada acima"
              }
            />
          </Field>
        ) : (
          <Field label="Entrada" htmlFor="deposit_cents">
            <CurrencyInput
              id="deposit_cents"
              name="deposit_cents"
              value={form.depositCents}
              onChange={(cents) => setForm((f) => ({ ...f, depositCents: cents }))}
              disabled={isSubmitting}
              inputClassName="min-h-11 md:min-h-10"
            />
          </Field>
        )}

        <Field label="Parcelas" htmlFor="installment_count">
          <Input
            id="installment_count"
            type="number"
            min={1}
            max={360}
            className="min-h-11 md:min-h-10"
            value={form.installmentCount}
            onChange={(e) => {
              const raw = e.target.value
              const parsedCount = raw === "" ? 0 : parseInt(raw, 10)
              setForm((f) => ({
                ...f,
                installmentCount: Number.isFinite(parsedCount) ? parsedCount : 0,
              }))
            }}
            disabled={isSubmitting}
            aria-label="Número de parcelas"
          />
        </Field>

        <Field label={firstDueDateLabel} htmlFor="first_due_date">
          <Input
            id="first_due_date"
            type="date"
            className="min-h-11 md:min-h-10"
            // Cycle 1 — T9: when the toggle is OFF the first due date
            // must be in the future (the schedule cannot start today).
            // When ON, the deposit has already happened, so today is
            // an acceptable first-due-date (operator will typically
            // pick today or a near-future date anyway).
            min={
              form.priorDepositPaidToggle
                ? formatLocalDate(new Date())
                : formatLocalDate(addDays(new Date(), 1))
            }
            value={form.firstDueDate}
            onChange={(e) =>
              setForm((f) => ({ ...f, firstDueDate: e.target.value }))
            }
            disabled={isSubmitting}
            aria-label="Primeiro vencimento"
          />
        </Field>

        <Field label="Método" htmlFor="payment_method">
          <select
            id="payment_method"
            aria-label="Método de pagamento"
            disabled={isSubmitting}
            className="min-h-11 w-full rounded-lg border border-input bg-card px-3 text-sm focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 md:min-h-10"
            value={form.paymentMethod}
            onChange={(e) =>
              setForm((f) => ({
                ...f,
                paymentMethod: e.target.value as PaymentMethod,
              }))
            }
          >
            {PAYMENT_METHODS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </Field>
      </div>

      {/* Cycle 1 — T7: paid-deposit sub-form. Revealed only when the
          toggle is on. paidAt defaults to today (see INITIAL_STATE). */}
      {form.priorDepositPaidToggle ? (
        <div
          data-testid="prior-deposit-paid-subform"
          className="grid gap-3 rounded-lg border border-border-subtle bg-surface-secondary/40 p-3 sm:grid-cols-2"
        >
          <Field label="Data do pagamento" htmlFor="prior_deposit_paid_at">
            <Input
              id="prior_deposit_paid_at"
              type="date"
              max={formatLocalDate(new Date())}
              className="min-h-11 md:min-h-10"
              value={form.priorDepositPaidAt}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  priorDepositPaidAt: e.target.value,
                }))
              }
              disabled={isSubmitting}
              aria-label="Data do pagamento da entrada"
            />
          </Field>
          <Field
            label="Método do pagamento"
            htmlFor="prior_deposit_paid_method"
          >
            <select
              id="prior_deposit_paid_method"
              aria-label="Método do pagamento da entrada"
              disabled={isSubmitting}
              className="min-h-11 w-full rounded-lg border border-input bg-card px-3 text-sm focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 md:min-h-10"
              value={form.priorDepositPaidMethod}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  priorDepositPaidMethod: e.target.value as PaymentMethod,
                }))
              }
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </Field>
          <Field
            label="Comprovante (opcional)"
            htmlFor="prior_deposit_receipt_url"
          >
            <Input
              id="prior_deposit_receipt_url"
              type="url"
              inputMode="url"
              maxLength={2000}
              className="min-h-11 md:min-h-10"
              placeholder="https://…"
              value={form.priorDepositReceiptUrl}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  priorDepositReceiptUrl: e.target.value,
                }))
              }
              disabled={isSubmitting}
              aria-label="URL do comprovante da entrada"
            />
          </Field>
          <Field
            label="Observações da entrada (opcional)"
            htmlFor="prior_deposit_notes"
          >
            <Textarea
              id="prior_deposit_notes"
              rows={2}
              maxLength={2000}
              className="min-h-11 md:min-h-10"
              placeholder="Notas sobre o pagamento da entrada"
              value={form.priorDepositNotes}
              onChange={(e) =>
                setForm((f) => ({ ...f, priorDepositNotes: e.target.value }))
              }
              disabled={isSubmitting}
              aria-label="Observações do pagamento da entrada"
            />
          </Field>
        </div>
      ) : null}

      <details className="group">
        <summary className="cursor-pointer text-sm font-medium text-muted-foreground marker:content-none [&::-webkit-details-marker]:hidden">
          <span className="underline-offset-2 group-open:underline">
            Observações (opcional)
          </span>
        </summary>
        <div className="mt-2">
          <Textarea
            id="notes"
            rows={2}
            maxLength={2000}
            placeholder="Notas internas sobre o acerto"
            value={form.notes}
            onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            disabled={isSubmitting}
            aria-label="Observações"
          />
        </div>
      </details>

      {formError && (
        <p role="alert" className="text-xs text-destructive">
          {formError}
        </p>
      )}

      <div
        data-testid="installment-preview"
        className="rounded-lg border border-border-subtle bg-surface-secondary/60 p-3"
      >
        <p className="mb-2 text-xs font-medium text-muted-foreground">
          Prévia
          {form.priorDepositPaidToggle && installments.length > 0 ? (
            <span className="font-mono tabular-nums">
              {" "}
              · {installments.length - 1} restante
              {installments.length - 1 === 1 ? "" : "s"} · {installments.length} no total
            </span>
          ) : installments.length > 0 ? (
            <span className="font-mono tabular-nums">
              {" "}
              · {installments.length}{" "}
              {installments.length === 1 ? "parcela" : "parcelas"}
            </span>
          ) : null}
        </p>
        {previewErrorMessage && (
          <p role="alert" className="mb-2 text-xs text-destructive">
            {previewErrorMessage}
          </p>
        )}
        <ul
          className={cn(
            "space-y-1 overflow-y-auto",
            isSurface ? "max-h-28" : "max-h-40",
          )}
        >
          {installments.map((inst) => (
            <li
              key={inst.position}
              className="font-mono text-xs tabular-nums text-muted-foreground"
            >
              {String(inst.position).padStart(2, "0")} ·{" "}
              {renderDueDate(inst.dueDate)} · R$ {fmtBRL(inst.amountCents)}
              {form.priorDepositPaidToggle && inst.position === 1
                ? ` · Pago${
                    inst.paidAt
                      ? ` · ${formatLocalDate(inst.paidAt)}`
                      : ""
                  }`
                : ""}
            </li>
          ))}
        </ul>
      </div>

      {!hideFooter ? (
        <div className="flex items-center justify-end gap-2 pt-1">
          {onCancel && (
            <Button
              type="button"
              variant="ghost"
              onClick={onCancel}
              disabled={isSubmitting}
            >
              Cancelar
            </Button>
          )}
          <Button type="submit" disabled={isSubmitting || !parsed.success}>
            {isSubmitting ? "Salvando…" : submitLabel}
          </Button>
        </div>
      ) : null}
    </form>
  )
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string
  htmlFor: string
  children: React.ReactNode
}) {
  return (
    <div className="min-w-0">
      <label
        htmlFor={htmlFor}
        className="block text-sm font-medium text-muted-foreground"
      >
        {label}
      </label>
      <div className="mt-1">{children}</div>
    </div>
  )
}
