import "server-only"
import { z } from "zod"
import { createClient } from "@/integrations/supabase/server"
import { generateInstallments } from "@/domains/payments/services/generate-installments"
import {
  DEFAULT_CURRENCY,
  type PaymentMethod,
} from "@/domains/payments/schemas/payment-plan"

interface ActivePlanRow {
  submission_id: string
}

/**
 * Won submissions without an active payment plan (for the /receivables pending
 * panel). The embedded `travelers` / `trip_groups` projections are
 * trimmed to the columns the panel renders (`full_name`, `name`) so we
 * never over-fetch PII (traveler email/phone) or duplicate the agency
 * scoping already enforced by the outer `trip_groups.agency_id` filter.
 *
 * PostgREST returns every embedded resource as an array literal even
 * for one-to-one joins, so the repository unwraps them at this
 * boundary before returning. Callers read `travelers.full_name` and
 * `trip_groups.name` directly, matching the singular-shape TypeScript
 * surface and the UI's projection.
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
 * panel). PostgREST anti-joins against an embedded resource are awkward to
 * express reliably, so we read won submissions and active plan submission_ids
 * in parallel and subtract via a Set — a single pass, O(N+M). The won query
 * caps at `options.limit` (default 50) so an agency with thousands of won
 * submissions does not OOM the response.
 */
export async function selectWonSubmissionsWithoutActivePlan(
  agencyId: string,
  options?: { limit?: number }
): Promise<WonSubmissionWithoutPlan[]> {
  const limit = options?.limit ?? 50
  const supabase = await createClient()

  const [submissionsResp, plansResp] = await Promise.all([
    supabase
      .from("trip_submissions")
      .select(
        "id, trip_group_id, traveler_id, status, submitted_at, travelers(id, full_name), trip_groups!inner(name)"
      )
      .eq("status", "won")
      .eq("trip_groups.agency_id", agencyId)
      .order("submitted_at", { ascending: false })
      .limit(limit),
    supabase
      .from("payment_plans")
      .select("submission_id")
      .eq("agency_id", agencyId)
      .is("archived_at", null),
  ])
  if (submissionsResp.error) throw submissionsResp.error
  if (plansResp.error) throw plansResp.error

  // PostgREST returns every embedded resource as an array literal even
  // for one-to-one joins. Unwrap to the singular shape so the consumer
  // reads `row.travelers.full_name` instead of `row.travelers[0].full_name`.
  interface RawWonRow {
    id: string
    trip_group_id: string
    traveler_id: string
    status: "won"
    submitted_at: string
    travelers:
      | { id: string; full_name: string }
      | Array<{ id: string; full_name: string }>
    trip_groups:
      | { name: string }
      | Array<{ name: string }>
  }
  const rawRows = ((submissionsResp.data ?? []) as unknown as RawWonRow[])
    .map((row): WonSubmissionWithoutPlan => ({
      id: row.id,
      trip_group_id: row.trip_group_id,
      traveler_id: row.traveler_id,
      status: "won",
      submitted_at: row.submitted_at,
      travelers: Array.isArray(row.travelers) ? row.travelers[0]! : row.travelers,
      trip_groups: Array.isArray(row.trip_groups) ? row.trip_groups[0]! : row.trip_groups,
    }))
  const activeSubmissionIds = new Set(
    ((plansResp.data as ActivePlanRow[] | null) ?? []).map((p) => p.submission_id)
  )
  return rawRows.filter((s) => !activeSubmissionIds.has(s.id))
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
}

/**
 * UUID-narrowed return shape for the create-plan RPC. The DB function
 * returns `uuid`; we keep the boundary tight so callers receive a
 * typed payload without `as string` casts at every site (mirrors the
 * `transition-to-won.ts` pattern).
 */
const rpcReturnSchema = z.string().uuid()

/** YYYY-MM-DD slice from a Date — the create-plan RPC consumes date-only strings. */
function toIsoDate(d: Date): string {
  return d.toISOString().substring(0, 10)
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
    firstDueDate: new Date(input.firstDueDate),
    today: new Date(),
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
      p_installments: installments.map((i) => ({
        position: i.position,
        dueDate: toIsoDate(i.dueDate),
        amountCents: i.amountCents,
      })),
    },
  )
  if (error) throw error

  const planId = rpcReturnSchema.parse(data)
  return { planId }
}
