import { z } from "zod"

/** ISO-4217 currency code for new payment plans. Brazil-only for MVP. */
export const DEFAULT_CURRENCY = "BRL"

/**
 * Hard cap on the cents fields (`totalCents`, `depositCents`,
 * `amountCents`, etc.). At R$ 1B (1e11 cents) the field comfortably
 * covers a luxury trip sale and the per-row cap stays an `int` in
 * Postgres. Anywhere this ceiling is referenced in the schema, this
 * constant is the single source of truth so a future relaxation is a
 * one-line edit.
 */
export const MAX_PAYMENT_CENTS = 1_000_000_000_00

export const paymentMethodSchema = z.enum([
  "pix",
  "credit_card",
  "boleto",
  "transfer",
  "cash",
  "other",
])

export type PaymentMethod = z.infer<typeof paymentMethodSchema>

const POSITIVE_CENTS_BOUND = z.number().int().positive().max(MAX_PAYMENT_CENTS)

/**
 * Date-only ISO-8601 (YYYY-MM-DD). The regex below is intentionally
 * loose (accepts impossible values like 2026-13-45) to stay in lock
 * step with the sibling `installment.ts` schema; strict day/month
 * validation is follow-up work documented in work.md.
 */
const dueDateSchema = z
  .string()
  .max(10)
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida (YYYY-MM-DD).")

/**
 * Shared cross-field rules for the payment-plan schemas. Both the
 * server-side `createPaymentPlanSchema` and the form-side
 * `makePaymentPlanFormFieldsSchema(totalCents)` apply identical
 * constraints (deposit <= total, deposit == total ⇒ single installment)
 * with the same Portuguese error copy so the UI never drifts from the
 * server's authoritative message. The form passes `totalCents` as the
 * second arg because the form does not own `totalCents` (the closed
 * value lives on the lead, not the plan form).
 */
export function applyPaymentPlanCrossFieldRules(
  input: { depositCents: number; installmentCount: number; totalCents: number },
  ctx: z.RefinementCtx
): void {
  if (input.depositCents > input.totalCents) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["depositCents"],
      message: "Entrada não pode exceder o valor total.",
    })
  }
  if (input.installmentCount > 1 && input.depositCents === input.totalCents) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["installmentCount"],
      message: "Entrada total exige parcela única.",
    })
  }
}

export const createPaymentPlanSchema = z
  .object({
    submissionId: z.string().max(36).uuid(),
    totalCents: POSITIVE_CENTS_BOUND,
    depositCents: z.number().int().nonnegative().max(MAX_PAYMENT_CENTS),
    installmentCount: z
      .number()
      .int()
      .min(1, "Número de parcelas deve ser entre 1 e 360.")
      .max(360),
    firstDueDate: dueDateSchema,
    paymentMethod: paymentMethodSchema,
    notes: z.string().max(2000).optional(),
  })
  .superRefine((input, ctx) =>
    applyPaymentPlanCrossFieldRules(
      {
        depositCents: input.depositCents,
        installmentCount: input.installmentCount,
        totalCents: input.totalCents,
      },
      ctx,
    ),
  )

export type CreatePaymentPlanInput = z.infer<typeof createPaymentPlanSchema>

/**
 * Form-side payload: what the user typed, before the action attaches
 * `submissionId` and `totalCents` (those come from the closed-value the
 * user just submitted in the status form, not the plan form).
 *
 * The cross-field rules (deposit <= total, deposit == total ⇒ single
 * installment) live on `makePaymentPlanFormFieldsSchema(totalCents)`
 * because they need the closed value the form receives via props.
 */
export const paymentPlanFormFieldsSchema = z.object({
  depositCents: z.number().int().nonnegative().max(MAX_PAYMENT_CENTS),
  installmentCount: z
    .number()
    .int()
    .min(1, "Número de parcelas deve ser entre 1 e 360.")
    .max(360),
  firstDueDate: dueDateSchema,
  paymentMethod: paymentMethodSchema,
  notes: z.string().max(2000).optional(),
})

export type PaymentPlanFormFieldsInput = z.infer<typeof paymentPlanFormFieldsSchema>

/**
 * Form-side refinement: the cross-field rules (deposit > total,
 * deposit == total with multi-installment) live on the server
 * `createPaymentPlanSchema`. The form mirrors them here because it does
 * not have access to `submissionId`, but it DOES know `totalCents`
 * (it's the closed-value the user is creating the plan against). The
 * error messages are kept identical to the server schema so the UI's
 * error copy does not drift between client and server.
 *
 * Returned shape is a fresh schema each call; cache it with useMemo so
 * per-keystroke renders don't pay the refinement cost unnecessarily.
 */
export function makePaymentPlanFormFieldsSchema(totalCents: number) {
  return paymentPlanFormFieldsSchema.superRefine((input, ctx) =>
    applyPaymentPlanCrossFieldRules(
      {
        depositCents: input.depositCents,
        installmentCount: input.installmentCount,
        totalCents,
      },
      ctx,
    ),
  )
}

/**
 * Wire shape for `archiveActivePaymentPlanForSubmissionAction`.
 * Lives in the schema (not the action) so the action can import it
 * next to the rest of the plan-validating surface and the value
 * shape can be shared with any future non-action caller (background
 * jobs, RLS reconcile scripts, etc.) without reaching into a server
 * action module.
 */
export const archivePlanInputSchema = z.object({
  submissionId: z.string().max(36).uuid(),
})

export type ArchivePlanInput = z.infer<typeof archivePlanInputSchema>

/**
 * Wire shape for `createPaymentPlanForSubmissionAction`. Combines the
 * form-side `paymentPlanFormFieldsSchema` payload with the two fields
 * the form does not own: `submissionId` (uuid) and `totalCents`
 * (closed value, derived from the won-lead's status history
 * metadata by the calling surface). The cross-field rules from
 * `createPaymentPlanSchema` apply (deposit <= total, deposit == total
 * with multi-installment). The action is the only place `totalCents`
 * is sourced from the won-lead metadata and joined with the user-typed
 * fields — keeping the schema adjacent to `createPaymentPlanSchema`
 * ensures the server's authoritative error messages stay in lock-step
 * with the form's `makePaymentPlanFormFieldsSchema(totalCents)`.
 *
 * The action schema is intentionally separate from
 * `createPaymentPlanSchema` so a future RPC-level relaxation does
 * not accidentally weaken the action's input contract.
 *
 * Note: named without the "Action" suffix so the client-safe barrel
 * (`@/domains/payments`) does not leak the server-only concept.
 * The schema itself is client-safe; only the naming previously
 * implied otherwise.
 */
export const createPaymentPlanForSubmissionSchema = z
  .object({
    submissionId: z.string().max(36).uuid(),
    totalCents: POSITIVE_CENTS_BOUND,
    paymentPlan: paymentPlanFormFieldsSchema,
  })
  // Cross-field rules are applied here (the same rules the form-side
  // `makePaymentPlanFormFieldsSchema(totalCents)` applies) because the
  // action has access to `totalCents` at the top level. Keeping them
  // co-located with the form's rules guarantees identical pt-BR error
  // copy and prevents a future drift between client + server messages.
  .superRefine((input, ctx) =>
    applyPaymentPlanCrossFieldRules(
      {
        depositCents: input.paymentPlan.depositCents,
        installmentCount: input.paymentPlan.installmentCount,
        totalCents: input.totalCents,
      },
      ctx,
    ),
  )

export type CreatePaymentPlanForSubmissionInput = z.infer<
  typeof createPaymentPlanForSubmissionSchema
>
