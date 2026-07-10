"use client"

import { useState } from "react"
import type { PaymentMethod } from "@/domains/payments/schemas/payment-plan"
import type {
  PaymentPlanBundle,
  PaymentPlanFormFieldsInput,
  PaymentPlanWithInstallments,
} from "@/domains/payments"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { InsightCallout } from "@/components/ui/insight-callout"
import { Panel } from "@/components/ui/panel"
import { PaymentPlanForm } from "@/components/payments/payment-plan-form"
import { isRevenueStatus } from "@/domains/leads"
import { payInstallment } from "@/domains/payments/actions"
import { isActionError } from "@/domains/_shared/action-result"
import { showError, showSuccess } from "@/lib/feedback"
import { formatBRLFromCents, formatDate } from "@/lib/format"

interface LeadPaymentPlanSectionProps {
  status: string
  paymentPlanBundle: PaymentPlanBundle | null
  flush?: boolean
  /**
   * Called after the user registers a pending installment so the
   * parent can refresh the bundle. Defaults to a no-op so the section
   * stays usable in tests / dead-paths where there is no owning drawer.
   */
  onRefresh?: () => void | Promise<void>
  /**
   * Gates the inline "Criar plano" create-later CTA on the
   * `NoPlanPanel`. Defaults to `false` so every existing caller that
   * does not pass it keeps the plain helper-text panel. The owning
   * surface passes `true` only when the current operator is allowed to
   * create a plan for an already-won lead.
   */
  canCreatePlan?: boolean
  /**
   * Closed value (in cents) the plan is created against. Forwarded to
   * the shared `PaymentPlanForm` so its cross-field rules (deposit <=
   * total, etc.) and installment preview use the right total. Defaults
   * to `0`; the form's `makePaymentPlanFormFieldsSchema(0)` then
   * refuses any non-zero deposit, surfacing a localized error instead
   * of silently generating an impossible plan.
   */
  totalCents?: number
  /**
   * Invoked with the form payload when the operator submits the inline
   * create-later form. The owning surface performs the actual
   * server-action call + refetch. Defaults to a no-op so the section
   * stays render-safe without a parent handler.
   */
  onCreatePlan?: (payload: PaymentPlanFormFieldsInput) => void | Promise<void>
}

const INSTALLMENT_STATUS_LABELS: Record<string, string> = {
  paid: "Pago",
  pending: "Pendente",
  canceled: "Cancelado",
}

export function LeadPaymentPlanSection({
  status,
  paymentPlanBundle,
  flush,
  onRefresh = () => {},
  canCreatePlan = false,
  totalCents = 0,
  onCreatePlan = () => {},
}: LeadPaymentPlanSectionProps) {
  if (!isRevenueStatus(status)) return null

  const activePlan = paymentPlanBundle?.activePlan ?? null
  const archivedPlans = paymentPlanBundle?.archivedPlans ?? []

  return (
    <>
      {activePlan ? (
        <ActivePlanPanel plan={activePlan} flush={flush} onRefresh={onRefresh} />
      ) : (
        <NoPlanPanel
          flush={flush}
          canCreatePlan={canCreatePlan}
          totalCents={totalCents}
          onCreatePlan={onCreatePlan}
        />
      )}
      {archivedPlans.length > 0 && (
        <ArchivedPlansPanel plans={archivedPlans} flush={flush} />
      )}
    </>
  )
}

function ActivePlanPanel({
  plan,
  flush,
  onRefresh,
}: {
  plan: PaymentPlanWithInstallments
  flush?: boolean
  onRefresh: () => void | Promise<void>
}) {
  // MVP invariant (locked in spec): when an installment has
  // status === "paid", paid_amount_cents === amount_cents.
  // Partial payments are out of MVP scope, so the reducer sums
  // amount_cents directly. If partial payments are ever introduced,
  // switch to summing paid_amount_cents exclusively and recomputing
  // the balance accordingly. The schema definition for
  // `payment_installments` is the single source of truth for the
  // invariant.
  const received = plan.payment_installments
    .filter((i) => i.status === "paid")
    .reduce((acc, i) => acc + i.amount_cents, 0)
  const balance = plan.total_cents - received

  return (
    <Panel title="Plano de pagamento" flush={flush}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2">
          <SummaryChip label="Contratado" value={formatBRLFromCents(plan.total_cents)} />
          <SummaryChip label="Recebido" value={formatBRLFromCents(received)} />
          <SummaryChip label="Saldo" value={formatBRLFromCents(balance)} />
        </div>
        <ul className="space-y-2">
          {plan.payment_installments.map((inst) => (
            <InstallmentRow
              key={inst.id}
              inst={inst}
              planPaymentMethod={plan.payment_method}
              onRefresh={onRefresh}
            />
          ))}
        </ul>
      </div>
    </Panel>
  )
}

function InstallmentRow({
  inst,
  planPaymentMethod,
  onRefresh,
}: {
  inst: PaymentPlanWithInstallments["payment_installments"][number]
  planPaymentMethod: PaymentMethod
  onRefresh: () => void | Promise<void>
}) {
  const [submittingId, setSubmittingId] = useState<string | null>(null)

  async function handleRegister() {
    setSubmittingId(inst.id)
    try {
      // `payInstallment` returns `ActionResult` (errors are surfaced as
      // a value), but it can still throw on unexpected runtime faults
      // (network reset, RPC layer panic, etc.). Wrap the call so those
      // surface as a localized toast instead of an unhandled
      // rejection.
      const result = await payInstallment({
        installmentId: inst.id,
        // Default the payment method to whatever the parent plan
        // recorded at creation. Without a method picker on this row
        // (MVP simplification), this is the only signal we have; a
        // future cycle can add a per-row "registrar" sheet that asks
        // for method/notes/receipt URL explicitly.
        paidMethod: planPaymentMethod,
      })
      if (isActionError(result)) {
        showError(result.error)
        return
      }
      showSuccess("Pagamento registrado.")
      await onRefresh()
    } catch (e) {
      console.error("[LeadPaymentPlanSection] payInstallment threw", e)
      showError("Não foi possível registrar o pagamento.")
    } finally {
      setSubmittingId(null)
    }
  }

  return (
    <li className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-card px-3 py-2.5">
      <div className="flex min-w-0 items-center gap-3">
        <span className="font-mono text-sm font-medium tabular-nums text-muted-foreground">
          {String(inst.position).padStart(2, "0")}
        </span>
        <div className="min-w-0">
          <p className="font-mono text-sm font-medium tabular-nums text-foreground">
            {formatBRLFromCents(inst.amount_cents)}
          </p>
          <p className="font-mono text-xs tabular-nums text-muted-foreground">
            {formatDate(inst.due_date)}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Badge
          // TODO(partial-payments): the current scheme is binary
          // (paid vs. everything-else). Once the schema captures
          // partial-amount payments, "paid-partial" needs its own
          // variant distinct from "paid" / "pending" / "canceled".
          variant={inst.status === "paid" ? "secondary" : "outline"}
          size="sm"
        >
          {INSTALLMENT_STATUS_LABELS[inst.status] ?? inst.status}
        </Badge>
        {inst.status === "pending" && (
          <Button
            size="sm"
            variant="outline"
            onClick={handleRegister}
            disabled={submittingId === inst.id}
            className="min-h-11 md:min-h-9"
          >
            {submittingId === inst.id ? "Registrando…" : "Registrar"}
          </Button>
        )}
      </div>
    </li>
  )
}

function NoPlanPanel({
  flush,
  canCreatePlan,
  totalCents,
  onCreatePlan,
}: {
  flush?: boolean
  canCreatePlan: boolean
  totalCents: number
  onCreatePlan: (payload: PaymentPlanFormFieldsInput) => void | Promise<void>
}) {
  const [showForm, setShowForm] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(payload: PaymentPlanFormFieldsInput) {
    setSubmitting(true)
    try {
      await onCreatePlan(payload)
      // Only collapse on success. If `onCreatePlan` throws (the
      // owning surface signals failure after surfacing its own
      // localized error toast), keep the form mounted so the
      // operator can fix the input and retry without losing their
      // typed values.
      setShowForm(false)
    } catch {
      // Swallow: the owning surface already surfaced the
      // sanitized error via its feedback module. We intentionally
      // do not re-show it here to avoid double toasts.
    } finally {
      setSubmitting(false)
    }
  }

  if (showForm) {
    return (
      <Panel title="Plano de pagamento" flush={flush}>
        <PaymentPlanForm
          totalCents={totalCents}
          onSubmit={handleSubmit}
          onCancel={() => setShowForm(false)}
          isSubmitting={submitting}
        />
      </Panel>
    )
  }

  return (
    <InsightCallout
      label="Atenção"
      headline={
        totalCents > 0 ? (
          <>
            Ganho sem plano ·{" "}
            <span className="font-mono tabular-nums">
              {formatBRLFromCents(totalCents)}
            </span>
          </>
        ) : (
          "Ganho sem plano"
        )
      }
      action={
        canCreatePlan ? (
          <Button
            data-testid="lead-payment-plan-cta-create"
            size="sm"
            onClick={() => setShowForm(true)}
            className="min-h-11 md:min-h-9"
          >
            Criar plano
          </Button>
        ) : undefined
      }
    >
      Crie o plano para acompanhar vencimentos e baixas.
    </InsightCallout>
  )
}

function ArchivedPlansPanel({
  plans,
  flush,
}: {
  plans: PaymentPlanWithInstallments[]
  flush?: boolean
}) {
  return (
    <Panel title={`Planos arquivados (${plans.length})`} flush={flush}>
      <details>
        <summary className="cursor-pointer text-xs text-muted-foreground">
          Ver histórico
        </summary>
        <ul className="mt-2 space-y-2">
          {plans.map((p) => (
            <li
              key={p.id}
              className="flex items-center justify-between gap-3 text-sm"
            >
              <span className="text-muted-foreground">
                {p.archived_at ? formatDate(p.archived_at) : ""}
              </span>
              <span className="font-mono font-medium tabular-nums">
                {formatBRLFromCents(p.total_cents)}
              </span>
            </li>
          ))}
        </ul>
      </details>
    </Panel>
  )
}

function SummaryChip({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-surface-secondary px-3 py-2">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="font-mono text-sm font-semibold tabular-nums text-foreground">{value}</p>
    </div>
  )
}
