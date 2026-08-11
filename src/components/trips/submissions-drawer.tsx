"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ExternalLink } from "lucide-react"
import { ResponsiveSurface } from "@/components/ui/responsive-surface"
import { Skeleton } from "@/components/ui/skeleton"
import { buttonVariants } from "@/components/ui/button"
import { Panel } from "@/components/ui/panel"
import { LeadStatusTransitionController } from "@/components/leads/lead-status-transition-controller"
import { PlanCreationSurface } from "@/components/payments/plan-creation-surface"
import {
  mergeActivity,
  findStatusSince,
  findClosedValueFromHistory,
  statusLabel,
  type LeadNoteRow,
  type StatusHistoryRow,
  type SubmissionStatus,
  type SubmissionWithTraveler,
} from "@/domains/leads"
import { createPaymentPlanForSubmissionAction } from "@/domains/payments/actions"
import type { PaymentPlanBundle, PaymentPlanFormFieldsInput } from "@/domains/payments"
import { isActionError } from "@/domains/_shared/action-result"
import { fmtBRL } from "@/lib/brl"
import { showError, showSuccess } from "@/lib/feedback"
import { LeadDrawerHero } from "./lead-drawer-hero"
import { ContactSection } from "./contact-section"
import { FormAnswersList } from "./form-answers-list"
import { LeadDrawerStatusStepper } from "./lead-drawer-status-stepper"
import { ActivityTimeline } from "./activity-timeline"
import { LeadPaymentPlanSection } from "./lead-payment-plan-section"

interface OtherSubmission {
  id: string
  trip_group_id: string
  status: SubmissionStatus
  submitted_at: string
  trip_groups: { name: string; slug: string; agency_id: string }
}

interface FormFieldRef {
  id: string
  label: string
  type: string
  options: Array<{ value: string; label: string }> | null
}

interface Props {
  tripId: string
  submissionId: string | null
  onClose: () => void
}

export function SubmissionsDrawer({ submissionId, onClose }: Props) {
  const [submission, setSubmission] = useState<SubmissionWithTraveler | null>(null)
  const [others, setOthers] = useState<OtherSubmission[]>([])
  const [history, setHistory] = useState<StatusHistoryRow[]>([])
  const [formFields, setFormFields] = useState<FormFieldRef[]>([])
  const [paymentPlanBundle, setPaymentPlanBundle] = useState<PaymentPlanBundle | null>(null)
  const [notes, setNotes] = useState<LeadNoteRow[]>([])
  const [userNames, setUserNames] = useState<Record<string, string>>({})
  const [creatingPlan, setCreatingPlan] = useState(false)
  const [planSurfaceOpen, setPlanSurfaceOpen] = useState(false)
  const [planTotalOverride, setPlanTotalOverride] = useState<number | null>(null)

  function resetState() {
    setSubmission(null)
    setOthers([])
    setHistory([])
    setFormFields([])
    setPaymentPlanBundle(null)
    setNotes([])
    setUserNames({})
    setPlanSurfaceOpen(false)
    setPlanTotalOverride(null)
  }

  async function loadSubmission(id: string): Promise<boolean> {
    try {
      const res = await fetch(`/api/submissions/${id}`)
      if (!res.ok) return false
      const data = await res.json()
      setSubmission(data.submission)
      setOthers(data.others ?? [])
      setHistory(data.history ?? [])
      setFormFields(data.formFields ?? [])
      setPaymentPlanBundle(data.paymentPlan ?? null)
      setNotes(data.notes ?? [])
      setUserNames(data.userNames ?? {})
      return true
    } catch (err) {
      console.error("loadSubmission failed:", err)
      return false
    }
  }

  useEffect(() => {
    if (!submissionId) return
    let cancelled = false
    // eslint-disable-next-line react-hooks/set-state-in-effect -- setState calls run after await fetch(), not synchronously
    loadSubmission(submissionId).then((ok) => {
      if (!ok && !cancelled) resetState()
    })
    return () => {
      cancelled = true
      resetState()
    }
  }, [submissionId])

  async function refetch() {
    if (!submission) return
    const ok = await loadSubmission(submission.id)
    if (!ok) showError("Não foi possível atualizar os dados do lead.")
  }

  async function handleCreatePlan(payload: PaymentPlanFormFieldsInput) {
    if (!submission) return
    if (creatingPlan) return
    // Prefer post-won override (closed value from the just-submitted
    // transition) so create works before history refetch lands; fall
    // back to the closed value derived from loaded history.
    const total = planTotalOverride ?? findClosedValueFromHistory(history) ?? 0
    if (!total || total <= 0) {
      // Defensive: the CTA gate should already have hidden the button
      // when this is true. If we ever reach this branch, refuse to
      // dispatch the action rather than send a fabricated total.
      showError("Não foi possível identificar o valor fechado do lead.")
      return
    }
    setCreatingPlan(true)
    try {
      const result = await createPaymentPlanForSubmissionAction({
        submissionId: submission.id,
        totalCents: total,
        paymentPlan: payload,
      })
      if (isActionError(result)) {
        // Keep PlanCreationSurface open so the operator can retry.
        showError(result.error)
        return
      }
      showSuccess(`Plano de R$ ${fmtBRL(total)} criado.`)
      setPlanSurfaceOpen(false)
      setPlanTotalOverride(null)
      await refetch()
    } finally {
      setCreatingPlan(false)
    }
  }

  const open = !!submissionId
  const loading = open && (!submission || submission.id !== submissionId)
  const currentStatus = submission?.status as SubmissionStatus | undefined
  const statusSince = findStatusSince(history, currentStatus, submission?.submitted_at ?? null)
  const firstName = submission?.travelers.full_name.split(" ")[0] ?? ""
  // The CTA is offered only when:
  //   1. the lead is currently `won` (the only status for which a
  //      create-later plan is meaningful — a "create plan for an
  //      already-won lead" is the explicit slice-D target),
  //   2. no active plan already exists (the active-plan guard is
  //      enforced server-side too, via a partial unique index + the
  //      RPC's NOT EXISTS check),
  //   3. we can derive a closed value from the won transition's
  //      metadata (the only source of truth for `totalCents`).
  // Role gating lives server-side (the RPC checks `agency_members`).
  const totalCents = findClosedValueFromHistory(history) ?? 0
  const canCreatePlan =
    currentStatus === "won" &&
    !paymentPlanBundle?.activePlan &&
    totalCents > 0
  // Post-won may open the surface before status/history refetch; override
  // carries the closed value from the transition form.
  const planTotalCents = planTotalOverride ?? totalCents

  return (
    <ResponsiveSurface
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={submission ? `Lead de ${submission.travelers.full_name}` : "Lead"}
      description="Contexto do lead e próxima ação de cobrança."
      contentClassName="w-full overflow-y-auto sm:max-w-lg p-0 flex flex-col"
    >
      {loading && (
        <div className="flex flex-col gap-5 px-3 md:px-6 py-5 md:py-6">
          <div className="flex items-center gap-3 pr-10">
            <Skeleton className="size-10 rounded-lg" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-3 w-1/3" />
            </div>
          </div>
          <Skeleton className="h-px w-full" />
          <div className="space-y-3">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        </div>
      )}

      {submission && submission.id === submissionId && currentStatus && (
        <div className="flex-1 flex flex-col gap-3 px-3 md:px-6 pb-6">
          <LeadDrawerHero
            fullName={submission.travelers.full_name}
            email={submission.travelers.email}
            phone={submission.travelers.phone}
            tripName={submission.trip_groups?.name ?? ""}
            submittedAt={submission.submitted_at}
            currentStatus={currentStatus}
            statusSince={statusSince ?? submission.submitted_at}
            source={submission.source}
          />

          <Panel
            title="Status"
            flush
            action={
              <LeadStatusTransitionController
                submissionId={submission.id}
                travelerFirstName={firstName}
                currentStatus={currentStatus}
                activePlanState={paymentPlanBundle?.activePlan ? "active" : "none"}
                triggerClassName={buttonVariants({ variant: "dark", size: "sm" })}
                triggerAriaLabel="Mudar status"
                triggerContent="Mudar status"
                offerPostWonPlan
                // Post-won runs before history refetch; closed value lives on
                // the post_won phase (PostWonBeat also disables at 0 cents).
                // Section CTA uses the full canCreatePlan gate below.
                canCreatePlan={!paymentPlanBundle?.activePlan}
                onRequestCreatePlan={({ closedCents }) => {
                  setPlanTotalOverride(closedCents)
                  setPlanSurfaceOpen(true)
                  void refetch()
                }}
                onComplete={async () => {
                  setPlanTotalOverride(null)
                  await refetch()
                }}
              />
            }
          >
            <LeadDrawerStatusStepper
              currentStatus={currentStatus}
              statusSince={statusSince ?? undefined}
            />
          </Panel>

          <LeadPaymentPlanSection
            status={currentStatus}
            paymentPlanBundle={paymentPlanBundle}
            flush
            onRefresh={refetch}
            canCreatePlan={canCreatePlan}
            totalCents={totalCents}
            travelerName={submission.travelers.full_name}
            tripName={submission.trip_groups?.name ?? "Viagem atual"}
            onRequestCreatePlan={() => {
              setPlanTotalOverride(null)
              setPlanSurfaceOpen(true)
            }}
          />

          <ContactSection
            email={submission.travelers.email}
            phone={submission.travelers.phone}
            fullName={submission.travelers.full_name}
            submissionId={submission.id}
            onMutate={refetch}
          />

          {Object.keys(submission.custom_field_values ?? {}).length > 0 && (
            <section
              className="border-t border-border-hairline pt-4"
              data-testid="submissions-drawer-answers-section"
            >
              <h3 className="mb-3 text-sm font-medium text-muted-foreground">
                Respostas
              </h3>
              <FormAnswersList
                answers={submission.custom_field_values ?? {}}
                fields={formFields}
                submissionId={submission.id}
                onMutate={refetch}
              />
            </section>
          )}

          <ActivityTimeline
            activity={mergeActivity(notes, history, (id) => userNames[id] ?? null).entries}
            submissionId={submission.id}
            onMutate={refetch}
          />

          {others.length > 0 && (
            <section
              className="border-t border-border-hairline pt-4"
              data-testid="submissions-drawer-others-section"
            >
              <h3 className="mb-3 text-sm font-medium text-muted-foreground">
                Outras viagens
              </h3>
              <ul className="divide-y divide-border">
                {others.map((o) => (
                  <li key={o.id}>
                    <Link
                      href={`/trips/${o.trip_group_id}/submissions`}
                      className="flex items-center justify-between gap-3 py-3 text-sm transition-colors hover:text-foreground/80"
                    >
                      <div className="min-w-0">
                        <p className="font-medium truncate text-foreground">{o.trip_groups.name}</p>
                        <p className="text-xs text-muted-foreground">
                          manifestou <span className="font-mono">{new Date(o.submitted_at).toLocaleDateString("pt-BR")}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground shrink-0">
                        {statusLabel(o.status)} <ExternalLink className="size-3" aria-hidden="true" />
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <PlanCreationSurface
            open={planSurfaceOpen}
            firstName={firstName}
            totalCents={planTotalCents}
            isSubmitting={creatingPlan}
            onOpenChange={(next) => {
              if (!next) {
                setPlanSurfaceOpen(false)
                setPlanTotalOverride(null)
              }
            }}
            onSubmit={handleCreatePlan}
          />
        </div>
      )}
    </ResponsiveSurface>
  )
}
