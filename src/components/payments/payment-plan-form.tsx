"use client"

import { useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { CurrencyInput } from "@/components/ui/currency-input"
import { Input, Textarea } from "@/components/ui/input"
import { fmtBRL } from "@/lib/brl"
import { formatLocalDate, parseLocalISODate } from "@/lib/format"
import { cn } from "@/lib/utils"
import {
  generateInstallments,
  makePaymentPlanFormFieldsSchema,
  type PaymentMethod,
  type PaymentPlanFormFieldsInput,
  type GeneratedInstallment,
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

function toISODate(d: Date): string {
  return d.toISOString().substring(0, 10)
}

interface FormState {
  depositCents: number
  installmentCount: number
  firstDueDate: string
  paymentMethod: PaymentMethod
  notes: string
}

const INITIAL_STATE: FormState = {
  depositCents: 0,
  installmentCount: 1,
  firstDueDate: formatLocalDate(new Date()),
  paymentMethod: "pix",
  notes: "",
}

const VALUE_LOCKED_HELPER =
  "Para alterar, volte o lead para negociação e marque como ganho de novo."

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

  const schema = useMemo(() => makePaymentPlanFormFieldsSchema(totalCents), [totalCents])
  const parsed = useMemo(
    () =>
      schema.safeParse({
        depositCents: form.depositCents,
        installmentCount: form.installmentCount,
        firstDueDate: form.firstDueDate,
        paymentMethod: form.paymentMethod,
        notes: form.notes || undefined,
      }),
    [schema, form]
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
      })
      return { installments: list, previewErrorMessage: null as string | null }
    } catch (e) {
      const message =
        e instanceof Error ? e.message : "Não foi possível gerar a prévia."
      return { installments: [] as GeneratedInstallment[], previewErrorMessage: message }
    }
  }, [parsed.success, form.depositCents, form.installmentCount, form.firstDueDate, totalCents])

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
    await onSubmit(payload)
  }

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

      {/* Primary decisions: money structure in a 2-col grid on sm+ */}
      <div
        className={cn(
          "grid gap-3",
          isSurface ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1",
        )}
      >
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

        <Field label="1º vencimento" htmlFor="first_due_date">
          <Input
            id="first_due_date"
            type="date"
            className="min-h-11 md:min-h-10"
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
          {installments.length > 0 ? (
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
              {toISODate(inst.dueDate)} · R$ {fmtBRL(inst.amountCents)}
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
