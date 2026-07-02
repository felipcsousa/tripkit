import { z } from "zod"

export const PAYMENT_PLAN_FIELD_MAX_CHARS = 10_000

/**
 * Pure helper for the FormData `paymentPlan` field on the lead-status
 * transition. Lives in the payments domain (not the leads domain)
 * because the canonical source of truth for the plan wire shape is
 * `@/domains/payments/schemas/payment-plan`. The leads action (which
 * is the only call site today) imports this helper rather than
 * redefining the parse contract, so a future payments-only entry point
 * can reuse it without crossing domains.
 *
 * The three return shapes mirror the three states the caller has to
 * distinguish:
 *
 *   - `absent`: the form-data entry is missing, an empty string, or a
 *     non-string value (e.g. File). The caller falls through to the
 *     generic `transition_submission_status` RPC — the legacy "mark
 *     won now, create plan later" path. The empty-string case is
 *     treated as absent (not invalid) so legacy forms that always
 *     set the key with an empty body behave identically to the
 *     field being unset.
 *   - `invalid`: the field is present, is a string, exceeds the size
 *     cap, is not valid JSON, or is not a JSON object. The caller
 *     surfaces INVALID_PAYMENT_PLAN to the user WITHOUT falling
 *     through to the generic RPC, because the user explicitly asked
 *     to create a plan and we should not silently transition them to
 *     "won" without one.
 *   - `ok`: a parsed record the caller can hand to
 *     `createPaymentPlanSchema` for shape validation.
 */
export type ParsePaymentPlanResult =
  | { status: "absent" }
  | { status: "ok"; value: Record<string, unknown> }
  | { status: "invalid"; error: string }

const jsonObjectSchema = z.record(z.string(), z.unknown())

export function parsePaymentPlanField(
  rawPaymentPlan: FormDataEntryValue | null | undefined,
  invalidErrorMessage: string
): ParsePaymentPlanResult {
  if (rawPaymentPlan === null || rawPaymentPlan === undefined) {
    return { status: "absent" }
  }
  if (typeof rawPaymentPlan !== "string") {
    return { status: "absent" }
  }
  if (rawPaymentPlan.length === 0) {
    return { status: "absent" }
  }
  if (rawPaymentPlan.length > PAYMENT_PLAN_FIELD_MAX_CHARS) {
    return { status: "invalid", error: invalidErrorMessage }
  }
  let raw: unknown
  try {
    raw = JSON.parse(rawPaymentPlan)
  } catch {
    return { status: "invalid", error: invalidErrorMessage }
  }
  const objectCheck = jsonObjectSchema.safeParse(raw)
  if (!objectCheck.success) {
    return { status: "invalid", error: invalidErrorMessage }
  }
  return { status: "ok", value: objectCheck.data }
}
