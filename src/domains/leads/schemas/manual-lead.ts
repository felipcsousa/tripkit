import { z } from "zod"

const PHONE_CHARS_REGEX = /^[\d+\-\s()]+$/

const CUSTOM_FIELD_KEY_REGEX = /^[\p{L}\p{N}_.-]{1,64}$/u
const CUSTOM_FIELD_MAX_KEYS = 50
const CUSTOM_FIELD_MAX_CHARS = 102_400

export const manualLeadFixedSchema = z.object({
  full_name: z.string().min(2).max(120),
  email: z.string().email().max(255),
  phone: z
    .string()
    .min(8)
    .max(20)
    .regex(PHONE_CHARS_REGEX, "Telefone contém caracteres inválidos"),
  party_size: z.number().int().min(1).max(99).default(1),
  notes: z.string().max(1000).optional(),
})

function customFieldLimits(value: Record<string, unknown>, ctx: z.RefinementCtx): void {
  const keys = Object.keys(value)
  if (keys.length > CUSTOM_FIELD_MAX_KEYS) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `Limite de ${CUSTOM_FIELD_MAX_KEYS} respostas excedido.`,
      path: [],
    })
    return
  }
  for (const k of keys) {
    if (!CUSTOM_FIELD_KEY_REGEX.test(k)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Chave "${k}" inválida.`,
        path: [k],
      })
      return
    }
  }
  if (JSON.stringify(value).length > CUSTOM_FIELD_MAX_CHARS) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `Respostas excedem o limite de ${CUSTOM_FIELD_MAX_CHARS} caracteres.`,
      path: [],
    })
  }
}

export const manualLeadKindSchema = z.object({
  kind: z.enum(["first", "confirm"]),
})

export const manualLeadFirstStepSchema = z
  .object({
    kind: z.literal("first"),
    trip_group_id: z.string().uuid(),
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
    trip_group_id: z.string().uuid(),
    fixed: manualLeadFixedSchema,
    custom: z
      .record(z.string(), z.unknown())
      .default({})
      .superRefine(customFieldLimits),
    confirm_reuse_traveler_id: z.string().uuid(),
    sync_traveler_fields: z.boolean(),
  })
  .strict()

export type ManualLeadFirstStepInput = z.infer<typeof manualLeadFirstStepSchema>
export type ManualLeadConfirmInput = z.infer<typeof manualLeadConfirmSchema>
export type ManualLeadFixed = z.infer<typeof manualLeadFixedSchema>