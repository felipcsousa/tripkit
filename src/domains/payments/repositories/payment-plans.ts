import "server-only"
import { z } from "zod"
import { createClient } from "@/integrations/supabase/server"
import { generateInstallments } from "@/domains/payments/services/generate-installments"
import {
  DEFAULT_CURRENCY,
  type PaymentMethod,
} from "@/domains/payments/schemas/payment-plan"
import { APP_TIME_ZONE, formatLocalDate, parseLocalISODate } from "@/lib/format"

/**
 * Won submissions without an active payment plan (for the /receivables pending
 * panel). Nested `travelers` / `trip_groups` mirror the panel projection
 * (`full_name`, `name`) — no email/phone PII. The repository maps flat
 * columns from `list_won_submissions_without_active_plan` into this shape.
 */
export interface WonSubmissionWithoutPlan {
  id: string
  trip_group_id: string
  traveler_id: string
  status: "won"
  submitted_at: string
  travelers: { id: string; full_name: string }
  trip_groups: { name: string }
}

interface WonSubmissionWithoutPlanRpcRow {
  id: string
  trip_group_id: string
  traveler_id: string
  /** RPC returns text; mapper always projects `"won"`. */
  status: string
  submitted_at: string
  traveler_full_name: string | null
  trip_group_name: string | null
}

export interface PaymentPlanWithInstallments {
  id: string
  submission_id: string
  total_cents: number
  currency: string
  deposit_cents: number
  installment_count: number
  first_due_date: string
  /**
   * `PaymentMethod` (Zod-derived literal union) — the same six values
   * the DB enum stores. Tightening the column at the source lets
   * downstream UI code skip the `paymentMethodSchema.safeParse(plan.payment_method)`
   * defensive branch and pass the value straight to `payInstallment`.
   */
  payment_method: PaymentMethod
  notes: string | null
  archived_at: string | null
  created_at: string
  /**
   * MVP invariant: when an installment's `status` is "paid",
   * `paid_amount_cents` MUST equal `amount_cents` (binary paid-vs-
   * everything-else, no partial payments). Consumers like the
   * `LeadPaymentPlanSection` reducer sum `amount_cents` directly
   * under this contract. If partial payments are introduced, this
   * row shape needs a "paid-partial" status, the reducer must switch
   * to `paid_amount_cents`, and the balance math in `LeadPaymentPlanSection`
   * needs to recompute outstanding per-row.
   */
  payment_installments: Array<{
    id: string
    position: number
    due_date: string
    amount_cents: number
    status: string
    paid_at: string | null
    paid_amount_cents: number | null
    paid_method: string | null
  }>
}

export interface PaymentPlanBundle {
  activePlan: PaymentPlanWithInstallments | null
  archivedPlans: PaymentPlanWithInstallments[]
}

/**
 * Won submissions without an active payment plan (for the /receivables pending
 * panel). Server-side `NOT EXISTS` anti-join runs **before** LIMIT inside
 * `list_won_submissions_without_active_plan`, so older unplanned won leads
 * still appear when the newest N already have plans — without shipping an
 * active-id list through a PostgREST `.not("id","in",…)` URL.
 */
export async function selectWonSubmissionsWithoutActivePlan(
  agencyId: string,
  options?: { limit?: number }
): Promise<WonSubmissionWithoutPlan[]> {
  const limit = options?.limit ?? 50
  const supabase = await createClient()

  const { data, error } = await supabase.rpc(
    "list_won_submissions_without_active_plan",
    {
      p_agency_id: agencyId,
      p_limit: limit,
    },
  )
  if (error) throw error

  return ((data ?? []) as WonSubmissionWithoutPlanRpcRow[]).map(
    (row): WonSubmissionWithoutPlan => ({
      id: row.id,
      trip_group_id: row.trip_group_id,
      traveler_id: row.traveler_id,
      status: "won",
      submitted_at: row.submitted_at,
      travelers: {
        id: row.traveler_id,
        full_name: row.traveler_full_name ?? "",
      },
      trip_groups: {
        name: row.trip_group_name ?? "",
      },
    }),
  )
}

/**
 * All payment plans for a submission (active + archived), each with its
 * installments, scoped by agency. Splits into the active plan (at most one,
 * enforced by the partial unique index) and historical archived plans.
 */
export async function selectPaymentPlanBundleForSubmission(
  submissionId: string,
  agencyId: string
): Promise<PaymentPlanBundle> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("payment_plans")
    .select(
      "*, payment_installments(id, position, due_date, amount_cents, status, paid_at, paid_amount_cents, paid_method)"
    )
    .eq("submission_id", submissionId)
    .eq("agency_id", agencyId)
    .order("created_at", { ascending: true })
  if (error) throw error

  // PostgREST `select("*", ...)` returns the row shape verbatim; the
  // embedded `payment_installments(...)` is an array literal, not a
  // nested object, so a single `unknown` cast at the boundary is the
  // narrowest admission we can make without writing per-column
  // projections.
  const rows = (data ?? []) as unknown as PaymentPlanWithInstallments[]
  const activePlan = rows.find((p) => p.archived_at === null) ?? null
  const archivedPlans = rows.filter((p) => p.archived_at !== null)
  return { activePlan, archivedPlans }
}

/**
 * Returns the subset of `submissionIds` that currently have an active
 * (non-archived) payment plan. Used by the revenue-exit guards to
 * prevent silently archiving plans during a bulk status change.
 *
 * Capped at 1000 ids to mirror the same defensive limit
 * `selectBulkSubmissionRows` applies upstream. Bulk action sizes
 * above that boundary would inflate the URL-encoded `.in(...)` payload
 * past PostgREST's default ceiling; the up-front agencyId validation
 * already restricts the surface, so a 1000-id cap leaves the call
 * well within the server's documented limits.
 *
 * Scoped by `agencyId` as defense-in-depth on top of RLS: even if a
 * caller forgot to validate agency ownership, the embedded
 * `agency_id` filter prevents cross-tenant leakage at the query layer.
 * The leads bulk action has already asserted a single agency among the
 * rows via `selectBulkSubmissionRows`, but the same function is also
 * reachable from future internal callers.
 */
export async function selectSubmissionIdsWithActivePlan(
  submissionIds: string[],
  agencyId: string
): Promise<Set<string>> {
  if (submissionIds.length === 0) return new Set<string>()
  if (submissionIds.length > 1000) {
    // Defense-in-depth size cap (mirrors `selectBulkSubmissionRows`).
    // The action's Zod schema caps the call at 200 ids, so this only
    // fires for future non-action callers (reconciliation jobs, etc.)
    // that bypass the schema. A raw `Error` is sufficient: the cap is
    // a developer-facing guard, not a user-facing message.
    throw new Error("Too many submission ids (max 1000).")
  }
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("payment_plans")
    .select("submission_id")
    .in("submission_id", submissionIds)
    .eq("agency_id", agencyId)
    .is("archived_at", null)
  if (error) throw error
  return new Set((data ?? []).map((p) => p.submission_id as string))
}

/**
 * Archive the active plan for a submission (set archived_at) and cancel only its
 * `pending` installments. Paid installments are left untouched (audit trail).
 * Idempotent: if no active plan exists, does nothing.
 *
 * The 3-step read→update→update flow previously ran in JS over two
 * separate tables. That left a window in which the plan was archived but
 * the installments were still `pending`, which the receivables KPIs
 * would count as outstanding. The whole flow now runs in a single
 * PL/pgSQL transaction (`archive_active_payment_plan_for_submission`)
 * defined by the migration of the same name.
 *
 * The underlying function reads `auth.uid()` directly (not from the
 * caller), and enforces agency membership server-side. The call site
 * no longer needs to forward `userId`.
 */
export async function archiveActivePaymentPlanForSubmission(input: {
  submissionId: string
  agencyId: string
}): Promise<void> {
  const supabase = await createClient()
  const { error } = await supabase.rpc(
    "archive_active_payment_plan_for_submission",
    {
      p_submission_id: input.submissionId,
      p_agency_id: input.agencyId,
    },
  )
  if (error) throw error
}

/**
 * Input shape for `createPaymentPlanForSubmission`. Mirrors the
 * form-side `PaymentPlanFormFieldsInput` + the three fields the form
 * does not own (`submissionId`, `totalCents`, `agencyId`).
 *
 * - `totalCents` is forwarded by the caller because the closed value
 *   lives on the won-lead's status history metadata, not on the form,
 *   and is needed to assert the cross-field rules (`deposit <= total`,
 *   etc.) the RPC enforces.
 * - `agencyId` is forwarded so the RPC can assert submission ↔ agency
 *   parity (P0001 if mismatch — mirrors `archive_active_payment_plan_for_submission`
 *   at migration 20260702190910). Without this parameter the RPC has
 *   no way to validate the caller-supplied submission actually
 *   belongs to the caller's agency.
 */
export interface CreatePaymentPlanForSubmissionInput {
  submissionId: string
  totalCents: number
  agencyId: string
  depositCents: number
  installmentCount: number
  firstDueDate: string
  paymentMethod: PaymentMethod
  notes?: string
  /**
   * Cycle 1 — T4: prior-deposit-paid metadata. When provided, the
   * generated position-1 installment carries the paid* fields so the
   * very same RPC write lands the row as `status='paid'`. Optional:
   * omitted (or `undefined`) preserves the legacy "deposit due on
   * day 0, paid later via payInstallment" behavior.
   */
  priorDepositPaid?: {
    paidAt: Date
    paidMethod: PaymentMethod
    paidAmountCents: number
    receiptUrl?: string
    notes?: string
  }
}

/**
 * UUID-narrowed return shape for the create-plan RPC. The DB function
 * returns `uuid`; we keep the boundary tight so callers receive a
 * typed payload without `as string` casts at every site (mirrors the
 * `transition-to-won.ts` pattern).
 */
const rpcReturnSchema = z.string().max(36).uuid()
/** YYYY-MM-DD slice from a Date — the create-plan RPC consumes date-only strings.
 *
 * Cycle 1 — T9 review: `d.toISOString().substring(0, 10)` would deliver
 * the UTC date, which a São Paulo operator at 22:00 BRT sees as
 * tomorrow. Reuse `formatLocalDate(..., APP_TIME_ZONE)` so the JS
 * generator and the DB-side overdue view (which uses
 * `(now() at time zone 'America/Sao_Paulo')::date`) agree on what
 * "today" means. */
function toIsoDate(d: Date): string {
  return formatLocalDate(d, APP_TIME_ZONE)
}

/** Parse a `YYYY-MM-DD` string into a `Date` anchored at noon UTC so the
 * generator's `addMonthsClamped` UTC math cannot drift the civil day
 * for São Paulo. `new Date("2026-09-15")` parses as `2026-09-15T00:00Z`,
 * which is `2026-09-14T21:00-03:00` in São Paulo; the noon-UTC anchor
 * (`parseLocalISODate`) keeps the SP civil date intact. */
function parseFirstDueDate(isoDate: string): Date {
  const parsed = parseLocalISODate(isoDate)
  if (!parsed) {
    throw new Error(`firstDueDate is not a valid YYYY-MM-DD: ${isoDate}`)
  }
  return parsed
}

/** Today in São Paulo civil time, anchored at noon UTC so it survives
 * the generator's `addMonthsClamped` without day drift. */
function todayAsCivilDate(): Date {
  const todayIso = formatLocalDate(new Date(), APP_TIME_ZONE)
  const parsed = parseLocalISODate(todayIso)
  if (!parsed) {
    throw new Error(`today is not a valid YYYY-MM-DD: ${todayIso}`)
  }
  return parsed
}

 /**
  * Create a payment plan for an already-won submission. Calls the
  * `create_payment_plan_for_submission` RPC, which asserts:
  *   - the submission is currently `status = 'won'`,
  *   - the caller's `agencyId` matches the submission's resolved
  *     agency (P0001 if mismatch — defense-in-depth against cross-
  *     tenant attempts; the JS-side `getCurrentAgencyId` is the
  *     authoritative source of the caller's agency),
  *   - the caller is a member of the submission's agency
  *     (reads `auth.uid()` server-side, mirroring
  *     `archive_active_payment_plan_for_submission`),
  *   - no active plan already exists for the submission
  *     (partial unique index also protects).
  *
  * The RPC does NOT mutate `trip_submissions.status` and does NOT
  * insert a `submission_status_history` row — unlike
  * `transition_to_won_with_payment_plan`. This is the only safe path to
  * add a plan to an already-won lead, because reusing the transition
  * RPC would write a spurious `won → won` audit row.
  */
export async function createPaymentPlanForSubmission(
  input: CreatePaymentPlanForSubmissionInput,
): Promise<{ planId: string }> {
  const installments = generateInstallments({
    totalCents: input.totalCents,
    depositCents: input.depositCents,
    installmentCount: input.installmentCount,
    firstDueDate: parseFirstDueDate(input.firstDueDate),
    today: todayAsCivilDate(),
    ...(input.priorDepositPaid && { priorDepositPaid: input.priorDepositPaid }),
  })

  const supabase = await createClient()
  const { data, error } = await supabase.rpc(
    "create_payment_plan_for_submission",
    {
      p_submission_id: input.submissionId,
      p_agency_id: input.agencyId,
      p_plan: {
        totalCents: input.totalCents,
        currency: DEFAULT_CURRENCY,
        depositCents: input.depositCents,
        installmentCount: input.installmentCount,
        firstDueDate: input.firstDueDate,
        paymentMethod: input.paymentMethod,
        notes: input.notes ?? null,
      },
      // Cycle 1 — T4: spread the paid* fields onto position 1 when
      // they are present on the generated installment. The conditional
      // spread keeps positions 2..N's payload identical to the legacy
      // behavior — no extra nulls, no extra keys.
      p_installments: installments.map((i) => {
        const base = {
          position: i.position,
          dueDate: toIsoDate(i.dueDate),
          amountCents: i.amountCents,
        }
        if (i.paidAt === undefined) return base
        return {
          ...base,
          paidAt: toIsoDate(i.paidAt),
          paidMethod: i.paidMethod,
          paidAmountCents: i.paidAmountCents,
          ...(i.receiptUrl && { receiptUrl: i.receiptUrl }),
          ...(i.notes && { notes: i.notes }),
        }
      }),
    },
  )
  if (error) throw error

  const planId = rpcReturnSchema.parse(data)
  return { planId }
}
