"use client"

import type { PaymentPlanBundle, PaymentPlanWithInstallments } from "@/domains/payments"
import {
  selectNextCollectionInstallment,
  splitInstallmentsForSchedule,
} from "@/domains/payments"
import { isRevenueStatus } from "@/domains/leads"
import { RegisterInstallmentPayment, UnmarkInstallmentPayment } from "@/components/payments/register-installment-payment"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { InsightCallout } from "@/components/ui/insight-callout"
import { Panel } from "@/components/ui/panel"
import { formatBRLFromCents, formatDate, formatLocalDate } from "@/lib/format"

const INSTALLMENT_STATUS_LABELS: Record<string, string> = {
  paid: "Pago",
  pending: "Pendente",
  canceled: "Cancelado",
}

interface LeadPaymentPlanSectionProps {
  status: string
  paymentPlanBundle: PaymentPlanBundle | null
  flush?: boolean
  onRefresh?: () => void | Promise<void>
  canCreatePlan?: boolean
  totalCents?: number
  travelerName?: string
  tripName?: string
  onRequestCreatePlan?: () => void
}

export function LeadPaymentPlanSection({
  status,
  paymentPlanBundle,
  flush,
  onRefresh = () => {},
  canCreatePlan = false,
  totalCents = 0,
  travelerName = "",
  tripName = "Viagem atual",
  onRequestCreatePlan = () => {},
}: LeadPaymentPlanSectionProps) {
  if (!isRevenueStatus(status)) return null

  const activePlan = paymentPlanBundle?.activePlan ?? null
  const archivedPlans = paymentPlanBundle?.archivedPlans ?? []

  return (
    <>
      {activePlan ? (
        <ActivePlanPanel
          plan={activePlan}
          flush={flush}
          travelerName={travelerName}
          tripName={tripName}
          onRefresh={onRefresh}
        />
      ) : (
        <NoPlanPanel
          canCreatePlan={canCreatePlan}
          totalCents={totalCents}
          travelerName={travelerName}
          onRequestCreatePlan={onRequestCreatePlan}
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
  travelerName,
  tripName,
  onRefresh,
}: {
  plan: PaymentPlanWithInstallments
  flush?: boolean
  travelerName: string
  tripName: string
  onRefresh: () => void | Promise<void>
}) {
  const today = formatLocalDate(new Date())
  const receivedInstallments = plan.payment_installments.filter(
    (installment) => installment.status === "paid",
  )
  const received = receivedInstallments.reduce(
    (total, installment) => total + installment.amount_cents,
    0,
  )
  const balance = Math.max(plan.total_cents - received, 0)
  const next = selectNextCollectionInstallment(
    plan.payment_installments,
    today,
  )
  const { pending, settled } = splitInstallmentsForSchedule(
    plan.payment_installments,
  )

  return (
    <Panel title="Plano de pagamento" flush={flush}>
      <div className="flex flex-col gap-5">
        <section aria-label="Resumo do plano">
          <p className="text-[11px] text-muted-foreground">Saldo a receber</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-foreground">
            {formatBRLFromCents(balance)}
          </p>
          <p className="mt-1 font-mono text-xs tabular-nums text-muted-foreground">
            {receivedInstallments.length} de {plan.payment_installments.length} parcelas recebidas · {formatBRLFromCents(plan.total_cents)} contratado
          </p>
        </section>

        {next ? (
          <section className="border-t border-border-hairline pt-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Próxima cobrança
            </p>
            <div className="mt-2 flex items-end justify-between gap-3">
              <div>
                <p className="font-mono text-xl font-semibold tabular-nums text-foreground">
                  {formatBRLFromCents(next.amount_cents)}
                </p>
                <p className="mt-1 font-mono text-xs tabular-nums text-muted-foreground">
                  Parcela {String(next.position).padStart(2, "0")} · {formatDate(next.due_date)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {dueState(next.due_date, today)}
                </p>
              </div>
              <RegisterInstallmentPayment
                installmentId={next.id}
                position={next.position}
                amountCents={next.amount_cents}
                dueDate={next.due_date}
                paidMethod={plan.payment_method}
                travelerName={travelerName}
                tripName={tripName}
                onRegistered={onRefresh}
                trigger={(open) => (
                  <Button type="button" variant="outline" onClick={open} className="min-h-11 md:min-h-9">
                    Registrar pagamento
                  </Button>
                )}
              />
            </div>
          </section>
        ) : (
          <p className="border-t border-border-hairline pt-4 text-sm font-medium text-foreground">
            Plano quitado
          </p>
        )}

        <details className="border-t border-border-hairline pt-3">
          <summary className="cursor-pointer text-sm font-medium text-foreground">
            Ver cronograma ({plan.payment_installments.length} parcelas)
          </summary>
          <div className="mt-3">
            {pending.length > 0 && (
              <ul className="border-t border-border-hairline">
                {pending.map((installment) => (
                  <ScheduleRow
                    key={installment.id}
                    installment={installment}
                    paymentMethod={plan.payment_method}
                    travelerName={travelerName}
                    tripName={tripName}
                  />
                ))}
              </ul>
            )}
            {settled.length > 0 && (
              <details className="mt-3 border-t border-border-hairline pt-3">
                <summary className="cursor-pointer text-xs text-muted-foreground">
                  Histórico ({settled.length})
                </summary>
                <ul className="mt-2 border-t border-border-hairline">
                  {settled.map((installment) => (
                    <ScheduleRow
                      key={installment.id}
                      installment={installment}
                      paymentMethod={plan.payment_method}
                      travelerName={travelerName}
                      tripName={tripName}
                      onRefresh={onRefresh}
                    />
                  ))}
                </ul>
              </details>
            )}
          </div>
        </details>
      </div>
    </Panel>
  )
}

function ScheduleRow({
  installment,
  paymentMethod,
  travelerName,
  tripName,
  onRefresh,
}: {
  installment: PaymentPlanWithInstallments["payment_installments"][number]
  paymentMethod: PaymentPlanWithInstallments["payment_method"]
  travelerName: string
  tripName: string
  onRefresh?: () => void | Promise<void>
}) {
  const isPaid = installment.status === "paid"
  return (
    <li className="flex items-center justify-between gap-3 border-b border-border-hairline py-3 last:border-b-0">
      <div className="flex min-w-0 items-center gap-3">
        <span className="font-mono text-xs tabular-nums text-muted-foreground">
          {String(installment.position).padStart(2, "0")}
        </span>
        <div className="min-w-0">
          <p className="font-mono text-sm font-medium tabular-nums text-foreground">
            {formatBRLFromCents(installment.amount_cents)}
          </p>
          <p className="font-mono text-xs tabular-nums text-muted-foreground">
            {formatDate(installment.due_date)}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Badge variant={isPaid ? "secondary" : "outline"} size="sm">
          {INSTALLMENT_STATUS_LABELS[installment.status] ?? installment.status}
        </Badge>
        {isPaid && onRefresh ? (
          <UnmarkInstallmentPayment
            installmentId={installment.id}
            position={installment.position}
            amountCents={installment.amount_cents}
            dueDate={installment.due_date}
            paidMethod={paymentMethod}
            travelerName={travelerName}
            tripName={tripName}
            onUnmarked={onRefresh}
            trigger={(open) => (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={open}
                className="min-h-11 md:min-h-9"
              >
                Estornar
              </Button>
            )}
          />
        ) : null}
      </div>
    </li>
  )
}

function dueState(dueDate: string, today: string): string {
  if (dueDate < today) return "Em atraso"
  if (dueDate === today) return "Vence hoje"
  return "Próximo vencimento"
}

function NoPlanPanel({
  canCreatePlan,
  totalCents,
  travelerName,
  onRequestCreatePlan,
}: {
  canCreatePlan: boolean
  totalCents: number
  travelerName: string
  onRequestCreatePlan: () => void
}) {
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
            onClick={() => onRequestCreatePlan()}
            aria-label={travelerName ? `Criar plano para ${travelerName}` : "Criar plano"}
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
          {plans.map((plan) => (
            <li
              key={plan.id}
              className="flex items-center justify-between gap-3 text-sm"
            >
              <span className="text-muted-foreground">
                {plan.archived_at ? formatDate(plan.archived_at) : ""}
              </span>
              <span className="font-mono font-medium tabular-nums">
                {formatBRLFromCents(plan.total_cents)}
              </span>
            </li>
          ))}
        </ul>
      </details>
    </Panel>
  )
}
