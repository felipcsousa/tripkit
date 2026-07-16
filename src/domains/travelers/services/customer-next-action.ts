/**
 * Customer 360 next-action derivation — pure client-safe service.
 *
 * Owns the priority policy (collect > create_plan > follow_up > null) and
 * the locked routes used by the Customer 360 fiche. Stays free of
 * `server-only`, Supabase, React, and framework imports; tasks that need
 * data (Task 2 / customer-detail loader) reach into the repositories and
 * call back into these pure helpers.
 *
 * No "none" kind in the union: callers render no block when the service
 * returns `null`. A fake `{ kind: "none" }` object would invite a second
 * banner that competes with the locked single-CTA contract.
 */

export type CustomerNextActionKind = "collect" | "create_plan" | "follow_up"

export type CustomerNextAction = {
  kind: CustomerNextActionKind
  /** CTA button text. */
  label: string
  /** Locked route map for the next action (see plan). */
  href: string
  /** Short signal shown above the CTA. */
  headline: string
  /** Supporting copy rendered with the action. */
  body: string
  /** `true` only for `collect` (terracota callout). */
  callout: boolean
}

export type CustomerNextActionInput = {
  travelerId: string
  overdueInstallmentsCount: number
  overdueAmountCents: number
  customerStatus: "novo" | "recorrente" | "em-viagem" | "vip"
  submissionsCount: number
  lastActivityAt: string | null
  /** Newest won submission without an active plan, or null. */
  wonWithoutPlan: { submissionId: string; tripGroupId: string } | null
  /** Latest non-terminal (or latest) submission target, or null. */
  followUp: { submissionId: string; tripGroupId: string } | null
  /** Override for deterministic tests; production passes `new Date()`. */
  now?: Date
}

type SubmissionLike = {
  id: string
  trip_group_id: string
  status: string
  submitted_at: string
}

const STALE_DAY_MS = 14 * 24 * 60 * 60 * 1000
const RECEIVABLES_TRAVELER_PATH = "/receivables"
const TRIP_SUBMISSIONS_PATH = "/trips"
const NON_TERMINAL_STATUSES = new Set(["new", "contacted", "negotiating"])

const brlCurrency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
})

function formatBrlFromCents(cents: number): string {
  // `pt-BR` formatter inserts U+00A0 (NBSP) between the symbol and the
  // amount; the spec test compares against a regular space, and locked
  // CTA copy reads better without an invisible character.
  return brlCurrency.format(cents / 100).replace(/\u00a0/g, " ")
}

function receivablesHref(travelerId: string): string {
  return `${RECEIVABLES_TRAVELER_PATH}?traveler=${encodeURIComponent(travelerId)}`
}

function submissionsHref(tripGroupId: string, submissionId: string): string {
  return `${TRIP_SUBMISSIONS_PATH}/${encodeURIComponent(tripGroupId)}/submissions?submission=${encodeURIComponent(submissionId)}`
}

function compareSubmittedAtDesc(a: SubmissionLike, b: SubmissionLike): number {
  return b.submitted_at.localeCompare(a.submitted_at)
}

function pickNewest(submissions: ReadonlyArray<SubmissionLike>): SubmissionLike | null {
  if (submissions.length === 0) return null
  let best = submissions[0]!
  for (let i = 1; i < submissions.length; i++) {
    const next = submissions[i]!
    if (compareSubmittedAtDesc(next, best) < 0) best = next
  }
  return best
}

/**
 * Newest submission with `status === "won"` that does not already have an
 * active payment plan. The repository is the only caller that owns the
 * active-plan lookup (Task 2 / customer-detail loader); this service stays
 * a pure structural pick.
 */
export function pickNewestWonWithoutActivePlan(
  submissions: ReadonlyArray<SubmissionLike>,
  activePlanSubmissionIds: ReadonlySet<string>,
): { submissionId: string; tripGroupId: string } | null {
  const candidates = submissions.filter(
    (s) => s.status === "won" && !activePlanSubmissionIds.has(s.id),
  )
  const chosen = pickNewest(candidates)
  return chosen ? { submissionId: chosen.id, tripGroupId: chosen.trip_group_id } : null
}

/**
 * Latest non-terminal submission by `submitted_at`; if every submission is
 * terminal, the latest of any status. Returns null on an empty list.
 */
export function pickFollowUpSubmission(
  submissions: ReadonlyArray<SubmissionLike>,
): { submissionId: string; tripGroupId: string } | null {
  const nonTerminal = submissions.filter((s) => NON_TERMINAL_STATUSES.has(s.status))
  const chosen = pickNewest(nonTerminal) ?? pickNewest(submissions)
  return chosen ? { submissionId: chosen.id, tripGroupId: chosen.trip_group_id } : null
}

function buildCollectAction(input: CustomerNextActionInput): CustomerNextAction {
  const label =
    input.overdueAmountCents > 0
      ? `Cobrar ${formatBrlFromCents(input.overdueAmountCents)}`
      : "Cobrar no Recebíveis"
  const plural = input.overdueInstallmentsCount > 1 ? "parcelas" : "parcela"
  return {
    kind: "collect",
    label,
    href: receivablesHref(input.travelerId),
    headline: `${input.overdueInstallmentsCount} ${plural} em atraso`,
    body: "Entre em contato para regularizar o pagamento.",
    callout: true,
  }
}

function buildCreatePlanAction(target: NonNullable<CustomerNextActionInput["wonWithoutPlan"]>): CustomerNextAction {
  return {
    kind: "create_plan",
    label: "Criar plano de pagamento",
    href: submissionsHref(target.tripGroupId, target.submissionId),
    headline: "Venda confirmada sem plano de pagamento",
    body: "Organize os próximos recebimentos desta venda.",
    callout: false,
  }
}

function buildFollowUpAction(target: NonNullable<CustomerNextActionInput["followUp"]>): CustomerNextAction {
  return {
    kind: "follow_up",
    label: "Continuar atendimento",
    href: submissionsHref(target.tripGroupId, target.submissionId),
    headline: "Atendimento aberto",
    body: "Retome a conversa para avançar este atendimento.",
    callout: false,
  }
}

function isStaleActivity(lastActivityAt: string | null, nowMs: number): boolean {
  if (lastActivityAt === null) return false
  const lastMs = new Date(lastActivityAt).getTime()
  if (Number.isNaN(lastMs)) return false
  return nowMs - lastMs > STALE_DAY_MS
}

function qualifiesForFollowUp(input: CustomerNextActionInput, nowMs: number): boolean {
  if (input.customerStatus === "novo" && input.submissionsCount <= 1) return true
  if (input.customerStatus !== "vip" && isStaleActivity(input.lastActivityAt, nowMs)) {
    return true
  }
  return false
}

/**
 * Resolve the single operational next action for the Customer 360 fiche,
 * or `null` when no signal has a routable target. Priority is strict:
 * `collect` overrides `create_plan` overrides `follow_up`.
 */
export function deriveCustomerNextAction(input: CustomerNextActionInput): CustomerNextAction | null {
  if (input.overdueInstallmentsCount > 0) {
    return buildCollectAction(input)
  }
  if (input.wonWithoutPlan) {
    return buildCreatePlanAction(input.wonWithoutPlan)
  }
  if (input.followUp && qualifiesForFollowUp(input, (input.now ?? new Date()).getTime())) {
    return buildFollowUpAction(input.followUp)
  }
  return null
}
