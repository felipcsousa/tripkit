import { z } from "zod"
import {
  APP_TIME_ZONE,
  formatLocalDate,
  validateStrictISODate,
} from "@/lib/format"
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
  // Cycle 1 — T9: round-trip calendar validation. The regex above
  // accepts impossible dates like 2026-02-31 (JS rolls them silently
  // into March). validateStrictISODate catches the roll so the user
  // sees a clear Portuguese message instead of a downstream crash.
  .refine((v) => validateStrictISODate(v) !== null, {
    message: "Data inválida (verifique dia/mês).",
  })

/**
 * Cycle 1 — T2: prior-deposit-paid sub-schema. Used by the
 * `Já recebi a entrada` toggle on the form: when the operator has
 * already collected the deposit outside the app, the schema carries
 * the receipt metadata so the deposit installment lands as `paid`
 * (status="paid", paid_at=paidAt, paid_method=paidMethod,
 * paid_amount_cents=amountCents) in the very same plan write.
 *
 * The schema is intentionally narrow:
 *   - paidAt is required (date-only, NOT a datetime — the deposit
 *     lands on a single calendar day).
 *   - paidMethod is required (must be one of the six enum values;
 *     mirrors `paymentMethodSchema`).
 *   - receiptUrl is optional; when present it MUST be http(s).
 *   - notes is optional (cap 2000 chars).
 *
 * The cross-field guards (deposit > 0, installmentCount >= 2,
 * paidAt <= today, paidAt <= firstDueDate) live on
 * `applyPaymentPlanCrossFieldRules` so the form + server schemas
 * share them.
 */
const receiptUrlSchema = z
  .string()
  .max(2000)
  .url()
  .refine(
    (url) => {
      try {
        const protocol = new URL(url).protocol
        return protocol === "http:" || protocol === "https:"
      } catch {
        return false
      }
    },
    { message: "URL deve usar protocolo http ou https." }
  )

export const priorDepositPaidSchema = z.object({
  paidAt: z
    .string()
    .max(10)
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida (YYYY-MM-DD).")
    // Cycle 1 — T9 review: strict calendar validation. `paidAt` is a
    // user-entered date, so apply the same round-trip check that
    // `dueDateSchema` uses to reject `2026-02-31` and friends. The
    // round-trip is timezone-safe (it uses UTC day read-back) so a
    // São Paulo user cannot accidentally accept a calendar roll.
    .refine((v) => validateStrictISODate(v) !== null, {
      message: "Data inválida (verifique dia/mês).",
    }),
  paidMethod: paymentMethodSchema,
  receiptUrl: receiptUrlSchema.optional(),
  notes: z.string().max(2000).optional(),
})

export type PriorDepositPaid = z.infer<typeof priorDepositPaidSchema>

/**
 * Shared cross-field rules for the payment-plan schemas. Both the
 * server-side `createPaymentPlanSchema` and the form-side
 * `makePaymentPlanFormFieldsSchema(totalCents)` apply identical
 * constraints (deposit <= total, deposit == total ⇒ single installment)
 *
 * Cycle 1 — T2: extends with the prior-deposit-paid guards. The new
 * block only runs when the form passes `priorDepositPaid` (otherwise
 * the legacy toggle-OFF behavior is unchanged). The guards:
 *   - require `depositCents > 0` (the toggle is meaningless without
 *     an actual deposit to mark as paid),
 *   - require `installmentCount >= 2` (deposit === total with a
 *     single installment is the legacy "paid in full" path — a paid
 *     deposit there would double up the same installment),
 *   - require `paidAt <= today` (you cannot register a deposit you
 *     have not yet collected),
 *   - require `paidAt <= firstDueDate` (the deposit must precede the
 *     first installment's due date).
 */
export function applyPaymentPlanCrossFieldRules(
  input: {
    depositCents: number
    installmentCount: number
    totalCents: number
    priorDepositPaid?: PriorDepositPaid
    firstDueDate?: string
  },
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
  if (input.priorDepositPaid) {
    if (input.depositCents <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["priorDepositPaid"],
        message: "Marque a entrada como paga apenas se houver entrada.",
      })
    }
    if (input.installmentCount < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["priorDepositPaid"],
        message:
          "Marque a entrada como paga apenas se houver pelo menos 2 parcelas.",
      })
    }
    if (input.firstDueDate) {
      // Cycle 1 — T9 review: use the Brazil/São Paulo civil date so the
      // "no future deposit" guard matches the operator's wall clock. The
      // previous `toISOString().substring(0, 10)` compared against UTC
      // and let a São Paulo user at 22:00 BRT submit "today" because
      // tomorrow had already started in UTC. `formatLocalDate` is the
      // same helper the view overdue migration uses, so the JS-side
      // guard and the DB-side TZ-aware overdue stay aligned.
      const todayCivil = formatLocalDate(new Date(), APP_TIME_ZONE)
      if (input.priorDepositPaid.paidAt > todayCivil) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["priorDepositPaid", "paidAt"],
          message: "Data do pagamento não pode ser no futuro.",
        })
      }
      if (input.priorDepositPaid.paidAt > input.firstDueDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["priorDepositPaid", "paidAt"],
          message:
            "Data do pagamento deve ser anterior ao primeiro vencimento.",
        })
      }
    }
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
    priorDepositPaid: priorDepositPaidSchema.optional(),
  })
  .superRefine((input, ctx) =>
    applyPaymentPlanCrossFieldRules(
      {
        depositCents: input.depositCents,
        installmentCount: input.installmentCount,
        totalCents: input.totalCents,
        priorDepositPaid: input.priorDepositPaid,
        firstDueDate: input.firstDueDate,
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
  priorDepositPaid: priorDepositPaidSchema.optional(),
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
        priorDepositPaid: input.priorDepositPaid,
        firstDueDate: input.firstDueDate,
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
        priorDepositPaid: input.paymentPlan.priorDepositPaid,
        firstDueDate: input.paymentPlan.firstDueDate,
      },
      ctx,
    ),
  )

export type CreatePaymentPlanForSubmissionInput = z.infer<
  typeof createPaymentPlanForSubmissionSchema
>
