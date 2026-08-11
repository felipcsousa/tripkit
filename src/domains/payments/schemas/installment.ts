import { z } from "zod"

const paymentMethodSchema = z.enum([
  "pix",
  "credit_card",
  "boleto",
  "transfer",
  "cash",
  "other",
])

const positiveCents = z.number().int().nonnegative().max(1_000_000_000_00)

export const installmentSchema = z.object({
  position: z.number().int().min(1).max(360),
  dueDate: z
    .string()
    .max(10)
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida (YYYY-MM-DD)."),
  amountCents: positiveCents.refine((v) => v > 0, "Valor deve ser positivo."),
})

export type Installment = z.infer<typeof installmentSchema>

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
  .optional()

const isoDateTimeSchema = z
  .string()
  .max(30)
  .regex(
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/,
    "paidAt deve ser um ISO 8601 datetime (ex.: 2026-06-18T12:30:00Z)."
  )

export const markInstallmentPaidSchema = z.object({
  installmentId: z.string().max(36).uuid(),
  paidAt: isoDateTimeSchema.optional(),
  paidMethod: paymentMethodSchema,
  receiptUrl: receiptUrlSchema,
  notes: z.string().max(2000).optional(),
})

export type MarkInstallmentPaidInput = z.infer<typeof markInstallmentPaidSchema>

// Cycle 3 — T25: reversibility schema. The repository nulls paid_* and
// prepends a `[revertido YYYY-MM-DD por user X — motivo: REASON]` line to
// `notes`, so the reason MUST be non-empty (defense-in-depth: an empty
// reason leaves an audit row with "motivo:" and nothing after it).
// AGENTS.md ReDoS rule: chain .max() before any string refinement.
export const unmarkInstallmentPaidSchema = z.object({
  installmentId: z.string().max(36).uuid(),
  reason: z
    .string()
    .max(500)
    .refine((v) => v.trim().length > 0, {
      message: "Motivo é obrigatório para estornar o pagamento.",
    }),
})

export type UnmarkInstallmentPaidInput = z.infer<typeof unmarkInstallmentPaidSchema>

export const InstallmentListItemSchema = z.object({
  id: z.string().max(36).uuid(),
  tripGroupId: z.string().max(36).uuid(),
  tripName: z.string().max(200),
  paymentPlanId: z.string().max(36).uuid(),
  position: z.number().int().min(1).max(360),
  dueDate: z.string().max(40),
  // Same ceiling as the upstream positiveCents (1e11 cents = R$ 1B) so a
  // roundtrip between InstallmentListItemSchema and installmentSchema
  // can't reject a value the other accepted.
  amountCents: z.number().int().min(0).max(1_000_000_000_00),
  effectiveStatus: z.enum(["pending", "paid", "overdue", "canceled"]),
  currency: z.string().length(3),
  paidAmountCents: z.number().int().min(0).max(1_000_000_000_00).nullable(),
  paidAt: z.string().max(40).nullable(),
})

export type InstallmentListItem = z.infer<typeof InstallmentListItemSchema>
