"use client"

import { useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { CurrencyInput } from "@/components/ui/currency-input"
import { Input, Textarea } from "@/components/ui/input"
import { fmtBRL } from "@/lib/brl"
import { formatLocalDate, parseLocalISODate } from "@/lib/format"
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
}

function toISODate(d: Date): string {
  // toISODate produces a UTC-anchored YYYY-MM-DD (good for the
  // installment audit log / database column). `formatLocalDate` (used
  // for the default `firstDueDate`) anchors at APP_TIME_ZONE so the
  // user west of UTC sees the calendar day they just clicked. Do NOT
  // swap the two helpers: using `toISODate(new Date())` for the
  // default surfaces "yesterday" for São Paulo users.
  return d.toISOString().substring(0, 10)
}

interface FormState {
  depositCents: number
  installmentCount: number
  firstDueDate: string
  paymentMethod: PaymentMethod
  notes: string
}

/**
 * Default first-due-date is the user's local "today", not UTC today —
 * `toISODate(new Date())` would render yesterday for users west of UTC
 * (São Paulo is 3h behind UTC), surfacing as the wrong day on first
 * paint. `formatLocalDate` anchors at the APP_TIME_ZONE so the rendered
 * `YYYY-MM-DD` matches what the user sees on the calendar.
 */
const INITIAL_STATE: FormState = {
  depositCents: 0,
  installmentCount: 1,
  firstDueDate: formatLocalDate(new Date()),
  paymentMethod: "pix",
  notes: "",
}

const VALUE_LOCKED_HELPER =
  "Para alterar este valor, volte o lead para negociação e marque como ganho novamente com o valor correto."

export function PaymentPlanForm({
  totalCents,
  onSubmit,
  onCancel,
  submitLabel = "Criar plano",
  isSubmitting = false,
}: PaymentPlanFormProps) {
  const [form, setForm] = useState<FormState>(INITIAL_STATE)

  // Validate the typed fields against a form-only schema. Cross-field
  // rules that need `totalCents` (deposit > total, deposit == total
  // with count > 1) live on `makePaymentPlanFormFieldsSchema(totalCents)`;
  // the form runs that builder once per render via useMemo so each
  // keystroke doesn't construct a fresh Zod schema instance.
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

  // The installment preview is generated from the same inputs but it
  // throws on impossible shapes (deposit > total). Surface that error
  // inline so the user sees WHY the preview disappeared instead of a
  // silent empty list. The function is called twice (once here, once
  // inside the action) but it's pure and cheap; memoizing trims the
  // per-keystroke rendering cost when the user is editing deposit.
  const { installments, previewErrorMessage } = useMemo(() => {
    if (!parsed.success)
      return { installments: [] as GeneratedInstallment[], previewErrorMessage: null }
    try {
      const parsedFirstDueDate = parseLocalISODate(form.firstDueDate)
      // The form schema requires `firstDueDate` to match `YYYY-MM-DD`
      // before this runs (see `paymentPlanFormFieldsSchema` →
      // `dueDateSchema`), so the parse cannot return null here in
      // practice. Throw a localized error if a future schema
      // relaxation ever lets a bad shape through, so the catch
      // block below surfaces it instead of an Invalid Date string.
      // See `@/lib/format.parseLocalISODate`.
      if (!parsedFirstDueDate) {
        throw new Error("Data do primeiro vencimento inválida.")
      }
      const list = generateInstallments({
        totalCents,
        depositCents: form.depositCents,
        installmentCount: form.installmentCount,
        // ParseLocalISODate anchors the date at noon UTC so timezone
        // shifts cannot bump it into the previous/next day and produce
        // an off-by-one preview.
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
      onSubmit={handleSubmit}
      className="space-y-4 rounded-xl border border-border bg-background p-4"
    >
      <div>
        <label className="block text-xs font-medium text-foreground">
          Valor fechado registrado
        </label>
        <div className="mt-1 flex min-h-11 items-center rounded-lg border border-input bg-muted px-3 font-mono text-sm tabular-nums text-muted-foreground md:min-h-10">
          R$ {fmtBRL(totalCents)}
        </div>
        <p className="mt-1 text-xs text-muted-foreground">{VALUE_LOCKED_HELPER}</p>
      </div>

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

      <Field label="Número de parcelas" htmlFor="installment_count">
        <Input
          id="installment_count"
          type="number"
          min={1}
          max={360}
          className="min-h-11 md:min-h-10"
          value={form.installmentCount}
          onChange={(e) => {
            // `parseInt` is radix-safe and handles "03" → 3 the way
            // users expect when they clear and retype. We do NOT
            // coerce NaN to 1 here: that would snap the controlled
            // input back to "1" the moment the user clears it, and
            // the next typed digit would land after "1" (e.g. typing
            // "3" into a cleared field would render "13" instead of
            // "3"). Empty input maps to 0 so the schema's min(1)
            // rule surfaces a clear, localized error in the form
            // error banner while the user is mid-typing.
            const raw = e.target.value
            const parsed = raw === "" ? 0 : parseInt(raw, 10)
            setForm((f) => ({
              ...f,
              installmentCount: Number.isFinite(parsed) ? parsed : 0,
            }))
          }}
          disabled={isSubmitting}
        />
      </Field>

      <Field label="Primeiro vencimento" htmlFor="first_due_date">
        <Input
          id="first_due_date"
          type="date"
          className="min-h-11 md:min-h-10"
          value={form.firstDueDate}
          onChange={(e) =>
            setForm((f) => ({ ...f, firstDueDate: e.target.value }))
          }
          disabled={isSubmitting}
        />
      </Field>

      <Field label="Método de pagamento" htmlFor="payment_method">
        <select
          id="payment_method"
          disabled={isSubmitting}
          className="min-h-11 w-full rounded-lg border border-input bg-card px-3 text-sm focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-60 md:min-h-10"
          value={form.paymentMethod}
          onChange={(e) =>
            setForm((f) => ({ ...f, paymentMethod: e.target.value as PaymentMethod }))
          }
        >
          {PAYMENT_METHODS.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
      </Field>

      <Field label="Observações (opcional)" htmlFor="notes">
        <Textarea
          id="notes"
          rows={3}
          maxLength={2000}
          placeholder="Notas internas sobre o acerto"
          value={form.notes}
          onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
          disabled={isSubmitting}
        />
      </Field>

      {formError && (
        <p role="alert" className="text-xs text-destructive">
          {formError}
        </p>
      )}

      <div data-testid="installment-preview">
        <p className="mb-2 text-xs font-medium text-foreground">
          Prévia das parcelas
        </p>
        {previewErrorMessage && (
          <p role="alert" className="mb-2 text-xs text-destructive">
            {previewErrorMessage}
          </p>
        )}
        <ul className="space-y-1">
          {installments.map((inst) => (
            <li
              key={inst.position}
              className="font-mono text-xs tabular-nums text-muted-foreground"
            >
              Parcela {inst.position} · {toISODate(inst.dueDate)} · R${" "}
              {fmtBRL(inst.amountCents)}
            </li>
          ))}
        </ul>
      </div>

      <div className="flex items-center justify-end gap-2">
        {onCancel && (
          <Button
            type="button"
            variant="outline"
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
    <div>
      <label htmlFor={htmlFor} className="block text-xs font-medium text-foreground">
        {label}
      </label>
      <div className="mt-1">{children}</div>
    </div>
  )
}
