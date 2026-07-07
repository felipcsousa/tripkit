"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ExternalLink } from "lucide-react"
import { Sheet, SheetContent } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { buttonVariants } from "@/components/ui/button"
import { Panel } from "@/components/ui/panel"
import {
  isRevenueStatus,
  statusLabel,
  type SubmissionStatus,
  type SubmissionWithTraveler,
} from "@/domains/leads"
import { updateSubmissionStatusAction } from "@/domains/leads/actions"
import { archiveActivePaymentPlanForSubmissionAction } from "@/domains/payments/actions"
import type { PaymentPlanBundle } from "@/domains/payments"
import { isActionError } from "@/domains/_shared/action-result"
import { showError, showSuccess } from "@/lib/feedback"
import { LeadDrawerHero } from "./lead-drawer-hero"
import { ContactSection } from "./contact-section"
import { FormAnswersList } from "./form-answers-list"
import { LeadDrawerStatusStepper } from "./lead-drawer-status-stepper"
import { LeadDrawerTimeline } from "./lead-drawer-timeline"
import { LeadStatusChangeDropdown } from "./lead-status-change-dropdown"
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
        showError("Não foi possível atualizar os dados do lead.")
      }
    } catch (err) {
      console.error("refetch failed:", err)
      showError("Não foi possível atualizar os dados do lead.")
    }
  }

  async function confirmRevenueExit() {
    if (!submission || !pendingExit) return
    const target = pendingExit
    setSaving(true)
    try {
      const fd = new FormData()
      fd.set("toStatus", target)
      fd.set("metadata", "{}")
      const result = await updateSubmissionStatusAction(submission.id, fd)
      if (isActionError(result)) {
        showError(result.error)
        return
      }
      const archiveResult = await archiveActivePaymentPlanForSubmissionAction({
        submissionId: submission.id,
      })
      if (isActionError(archiveResult)) {
        showError(archiveResult.error)
      }
      await refetch()
      setPendingExit(null)
      const label = target
      showSuccess(
        `${submission.travelers.full_name.split(" ")[0] ?? submission.travelers.full_name} movido para ${label}`
      )
    } finally {
      setSaving(false)
    }
  }

  async function handleBeforeChange(target: SubmissionStatus): Promise<boolean> {
    if (!submission) return false
    if (
      isRevenueStatus(submission.status) &&
      !isRevenueStatus(target) &&
      paymentPlanBundle?.activePlan
    ) {
      setPendingExit(target)
      return false
    }
    return true
  }

  const open = !!submissionId
  const loading = open && (!submission || submission.id !== submissionId)
  const currentStatus = submission?.status as SubmissionStatus | undefined
  const statusSince = findStatusSince(history, currentStatus, submission?.submitted_at ?? null)
  const firstName = submission?.travelers.full_name.split(" ")[0] ?? ""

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

            <Panel
              title="Status"
              flush
              action={
                <LeadStatusChangeDropdown
                  submissionId={submission.id}
                  travelerName={firstName}
                  currentStatus={currentStatus}
                  triggerClassName={buttonVariants({ variant: "dark", size: "sm" })}
                  triggerAriaLabel="Mudar status"
                  triggerContent="Mudar status"
                  align="end"
                  onComplete={refetch}
                  onBeforeChange={handleBeforeChange}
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
            />

            {pendingExit && (
              <RevenueExitConfirmDialog
                onCancel={() => setPendingExit(null)}
                onConfirm={confirmRevenueExit}
                saving={saving}
              />
            )}

            <ContactSection
              email={submission.travelers.email}
              phone={submission.travelers.phone}
            />

            {Object.keys(submission.custom_field_values ?? {}).length > 0 && (
              <section className="border-t border-border-hairline pt-4">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground mb-3">
                  Respostas
                </h3>
                <FormAnswersList
                  answers={submission.custom_field_values ?? {}}
                  fields={formFields}
                />
              </section>
            )}

            {history.length > 0 && <LeadDrawerTimeline history={history} />}

            {others.length > 0 && (
              <section className="border-t border-border-hairline pt-4">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground mb-3">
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
              </section>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
