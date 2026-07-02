"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ExternalLink } from "lucide-react"
import { Sheet, SheetContent } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { Panel } from "@/components/ui/panel"
import {
  isRevenueStatus,
  statusLabel,
  type SubmissionStatus,
  type SubmissionWithTraveler,
} from "@/domains/leads"
import { updateSubmissionStatusAction } from "@/domains/leads/actions"
import { archiveActivePaymentPlanForSubmissionAction } from "@/domains/payments/actions"
import type { PaymentPlanBundle, PaymentPlanFormFieldsInput } from "@/domains/payments"
import { isActionError } from "@/domains/_shared/action-result"
import { showError, showSuccess } from "@/lib/feedback"
import { LeadDrawerHero } from "./lead-drawer-hero"
import { ContactSection } from "./contact-section"
import { FormAnswersList } from "./form-answers-list"
import { LeadDrawerStatusStepper } from "./lead-drawer-status-stepper"
import { LeadDrawerTimeline } from "./lead-drawer-timeline"
import { StatusExpansionForm } from "./status-expansion-form"
import { LeadPaymentPlanSection } from "./lead-payment-plan-section"
import { RevenueExitConfirmDialog } from "./revenue-exit-confirm-dialog"

interface OtherSubmission {
  id: string
  trip_group_id: string
  status: SubmissionStatus
  submitted_at: string
  trip_groups: { name: string; slug: string; agency_id: string }
}

interface StatusHistoryRow {
  id: string
  from_status: SubmissionStatus | null
  to_status: SubmissionStatus
  changed_at: string
  changed_by_user_id: string | null
  metadata: Record<string, unknown> | null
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

function findStatusSince(
  history: StatusHistoryRow[],
  currentStatus: SubmissionStatus | undefined,
  fallback: string | null
): string | null {
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i].to_status === currentStatus) return history[i].changed_at
  }
  return fallback
}

export function SubmissionsDrawer({ submissionId, onClose }: Props) {
  const [submission, setSubmission] = useState<SubmissionWithTraveler | null>(null)
  const [others, setOthers] = useState<OtherSubmission[]>([])
  const [history, setHistory] = useState<StatusHistoryRow[]>([])
  const [formFields, setFormFields] = useState<FormFieldRef[]>([])
  const [paymentPlanBundle, setPaymentPlanBundle] = useState<PaymentPlanBundle | null>(null)
  const [expandedStatus, setExpandedStatus] = useState<SubmissionStatus | null>(null)
  const [pendingExit, setPendingExit] = useState<SubmissionStatus | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!submissionId) return
    let cancelled = false
    fetch(`/api/submissions/${submissionId}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r)))
      .then(
        (data: {
          submission: SubmissionWithTraveler
          others: OtherSubmission[]
          history: StatusHistoryRow[]
          formFields?: FormFieldRef[]
          paymentPlan?: PaymentPlanBundle
        }) => {
          if (cancelled) return
          setSubmission(data.submission)
          setOthers(data.others)
          setHistory(data.history)
          setFormFields(data.formFields ?? [])
          setPaymentPlanBundle(data.paymentPlan ?? null)
        }
      )
      .catch(() => {
        if (cancelled) return
        setSubmission(null)
        setOthers([])
        setHistory([])
        setFormFields([])
        setPaymentPlanBundle(null)
      })
    return () => {
      cancelled = true
      setSubmission(null)
      setOthers([])
      setHistory([])
      setFormFields([])
      setPaymentPlanBundle(null)
      setExpandedStatus(null)
      setPendingExit(null)
    }
  }, [submissionId])

  async function refetch() {
    if (!submission) return
    try {
      const res = await fetch(`/api/submissions/${submission.id}`)
      if (res.ok) {
        const data = await res.json()
        setSubmission(data.submission)
        setHistory(data.history)
        setPaymentPlanBundle(data.paymentPlan ?? null)
      } else {
        // Non-2xx is a real failure the user must see — a stale
        // drawer would let them re-submit a transition the server
        // already rejected, compounding the bug.
        showError("Não foi possível atualizar os dados do lead.")
      }
    } catch (err) {
      console.error("refetch failed:", err)
      showError("Não foi possível atualizar os dados do lead.")
    }
  }

  /**
   * Shared status-transition flow used by both the status-expansion
   * form (`applyStatusChange`) and the revenue-exit confirmation
   * (`confirmRevenueExit`). Centralizes the guard / FormData wiring /
   * error-surfacing / refetch dance so the two call sites can stay
   * tiny and the saving state can never desync between them.
   *
   * Order of operations:
   *   1. updateSubmissionStatusAction runs (the actual transition).
   *   2. On success, the optional `onSuccess` runs (revenue exit
   *      uses this to archive the active payment plan; errors are
   *      surfaced via showError but do NOT abort the refetch).
   *   3. The refetch runs inside `finally` so a failed refetch —
   *      OR an exception inside `onSuccess` — still resets the
   *      saving state and re-pulls the server snapshot.
   *   4. After refetch, the success toast fires only when the
   *      transition itself succeeded (a failed onSuccess shows its
   *      own error toast and skips the success path).
   *   5. The expanded form + pending-exit state clear on success.
   */
  async function runStatusTransition(
    target: SubmissionStatus,
    fd: FormData,
    onSuccess?: () => Promise<void> | void,
    successMessage?: string,
  ) {
    if (!submission || saving) return
    setSaving(true)
    let succeeded = false
    try {
      const result = await updateSubmissionStatusAction(submission.id, fd)
      if (isActionError(result)) {
        showError(result.error)
        return
      }
      succeeded = true
      if (onSuccess) {
        await onSuccess()
      }
    } finally {
      await refetch()
      if (succeeded) {
        setExpandedStatus(null)
        setPendingExit(null)
        if (successMessage) showSuccess(successMessage)
      }
      setSaving(false)
    }
  }

  async function applyStatusChange(
    target: SubmissionStatus,
    metadata?: Record<string, unknown>,
    paymentPlan?: PaymentPlanFormFieldsInput,
  ) {
    const fd = new FormData()
    fd.set("toStatus", target)
    if (metadata) fd.set("metadata", JSON.stringify(metadata))
    if (paymentPlan) fd.set("paymentPlan", JSON.stringify(paymentPlan))

    const successMessage =
      target === "won"
        ? paymentPlan
          ? "Lead marcado como ganho. O plano de pagamento foi criado."
          : "Lead marcado como ganho. Crie um plano de pagamento para acompanhar recebíveis."
        : undefined

    await runStatusTransition(target, fd, undefined, successMessage)
  }

  function handleStepperSelect(target: SubmissionStatus) {
    if (!submission || target === submission.status) return
    if (saving) return
    if (
      isRevenueStatus(submission.status) &&
      !isRevenueStatus(target) &&
      paymentPlanBundle?.activePlan
    ) {
      setExpandedStatus(null)
      setPendingExit(target)
      return
    }
    if (target === "new") {
      applyStatusChange(target)
      return
    }
    setExpandedStatus(target)
  }

  async function confirmRevenueExit() {
    if (!submission || !pendingExit) return
    const target = pendingExit

    const fd = new FormData()
    fd.set("toStatus", target)

    // Transition first; if it fails, plan is untouched (recoverable).
    // If transition succeeds but archive fails, the plan stays active on
    // a non-won lead — annoying but not data loss. Surface the error
    // and still refetch so the UI reflects the partial state.
    await runStatusTransition(target, fd, async () => {
      const archiveResult = await archiveActivePaymentPlanForSubmissionAction({
        submissionId: submission.id,
      })
      if (isActionError(archiveResult)) {
        showError(archiveResult.error)
      }
    })
  }

  const open = !!submissionId
  const loading = open && (!submission || submission.id !== submissionId)
  const currentStatus = submission?.status as SubmissionStatus | undefined
  const targetStatus = expandedStatus ?? null

  const statusSince = findStatusSince(history, currentStatus, submission?.submitted_at ?? null)

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent
        side="right"
        className="w-full overflow-y-auto sm:max-w-lg p-0 flex flex-col bg-background"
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
              submittedAt={submission.submitted_at}
              currentStatus={currentStatus}
              statusSince={statusSince ?? submission.submitted_at}
              source={submission.source}
            />

            <LeadDrawerStatusStepper
              currentStatus={currentStatus}
              statusSince={statusSince ?? undefined}
              onSelect={handleStepperSelect}
              disabled={saving}
              flush
            />

            {pendingExit && (
              <RevenueExitConfirmDialog
                onCancel={() => setPendingExit(null)}
                onConfirm={confirmRevenueExit}
                saving={saving}
              />
            )}

            {targetStatus && targetStatus !== "new" && !pendingExit && (
              <StatusExpansionForm
                targetStatus={targetStatus}
                onCancel={() => setExpandedStatus(null)}
                onSave={(payload) =>
                  applyStatusChange(targetStatus, payload.metadata, payload.paymentPlan)
                }
                saving={saving}
              />
            )}

            <LeadPaymentPlanSection
              status={currentStatus}
              paymentPlanBundle={paymentPlanBundle}
              flush
              onRefresh={refetch}
            />

            <ContactSection
              email={submission.travelers.email}
              phone={submission.travelers.phone}
              flush
            />

            {Object.keys(submission.custom_field_values ?? {}).length > 0 && (
              <Panel title="Respostas" flush>
                <FormAnswersList
                  answers={submission.custom_field_values ?? {}}
                  fields={formFields}
                />
              </Panel>
            )}

            {history.length > 0 && <LeadDrawerTimeline history={history} flush />}

            {others.length > 0 && (
              <Panel title="Outras viagens" counter={others.length} flush>
                <ul className="space-y-2">
                  {others.map((o) => (
                    <li key={o.id}>
                      <Link
                        href={`/trips/${o.trip_group_id}/submissions`}
                        className="flex items-center justify-between gap-3 rounded-lg border border-border-subtle bg-background p-3 text-sm transition-colors hover:bg-muted"
                      >
                        <div className="min-w-0">
                          <p className="font-medium truncate">{o.trip_groups.name}</p>
                          <p className="text-xs text-muted-foreground">
                            manifestou {new Date(o.submitted_at).toLocaleDateString("pt-BR")}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground shrink-0">
                          {statusLabel(o.status)} <ExternalLink className="size-3" />
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
