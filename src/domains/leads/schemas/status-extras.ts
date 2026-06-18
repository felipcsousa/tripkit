import { z } from "zod"

export const LOSS_REASON_VALUES = ["price", "date", "competitor", "no_response", "other"] as const

export type LossReason = (typeof LOSS_REASON_VALUES)[number]

export const CONTACT_METHOD_VALUES = ["whatsapp", "phone", "email", "in_person"] as const

export type ContactMethod = (typeof CONTACT_METHOD_VALUES)[number]

export const lossReasonSchema = z.enum(LOSS_REASON_VALUES)
export const contactMethodSchema = z.enum(CONTACT_METHOD_VALUES)

export const STATUS_EXTRAS = {
  new: z.object({}).strict(),
  contacted: z
    .object({
      contact_method: contactMethodSchema.optional(),
      notes: z.string().max(2000).optional(),
    })
    .strict(),
  negotiating: z
    .object({
      quoted_value_cents: z.number().int().nonnegative().optional(),
      notes: z.string().max(2000).optional(),
    })
    .strict(),
  won: z
    .object({
      closed_value_cents: z.number().int().nonnegative(),
      booking_confirmed: z.boolean().optional(),
      notes: z.string().max(2000).optional(),
    })
    .strict(),
  lost: z
    .object({
      loss_reason: lossReasonSchema,
      notes: z.string().max(2000).optional(),
    })
    .strict(),
} as const

export type StatusExtrasKey = keyof typeof STATUS_EXTRAS
