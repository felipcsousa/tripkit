import { z } from "zod"
import { PHONE_CHARS_REGEX, customFieldLimits } from "./custom-field-limits"

export const manualLeadFixedSchema = z.object({
  full_name: z.string().min(2).max(120),
  email: z.string().max(255).email(),
  phone: z
    .string()
    .min(8)
    .max(20)
    .regex(PHONE_CHARS_REGEX, "Telefone contém caracteres inválidos"),
  notes: z.string().max(1000).optional(),
})

export const manualLeadKindSchema = z.object({
  kind: z.enum(["first", "confirm"]),
})

export const manualLeadFirstStepSchema = z
  .object({
    kind: z.literal("first"),
    trip_group_id: z.string().max(36).uuid(),
    fixed: manualLeadFixedSchema,
    custom: z
      .record(z.string(), z.unknown())
      .default({})
      .superRefine(customFieldLimits),
  })
  .strict()

export const manualLeadConfirmSchema = z
  .object({
    kind: z.literal("confirm"),
    trip_group_id: z.string().max(36).uuid(),
    fixed: manualLeadFixedSchema,
    custom: z
      .record(z.string(), z.unknown())
      .default({})
      .superRefine(customFieldLimits),
    confirm_reuse_traveler_id: z.string().max(36).uuid(),
    sync_traveler_fields: z.boolean(),
  })
  .strict()

export type ManualLeadFirstStepInput = z.infer<typeof manualLeadFirstStepSchema>
export type ManualLeadConfirmInput = z.infer<typeof manualLeadConfirmSchema>
export type ManualLeadFixed = z.infer<typeof manualLeadFixedSchema>