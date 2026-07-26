import { z } from "zod"
import { PHONE_CHARS_REGEX, customFieldLimits } from "./custom-field-limits"

export const updateLeadContactSchema = z.object({
  submissionId: z.string().max(36).uuid(),
  fullName: z.string().min(2).max(120),
  email: z.string().max(255).email(),
  phone: z.string()
    .min(8)
    .max(20)
    .regex(PHONE_CHARS_REGEX, "Telefone contém caracteres inválidos")
    .refine((s) => s.replace(/\D/g, "").length >= 8, "Telefone deve conter pelo menos 8 dígitos"),
})

export const updateCustomFieldValuesSchema = z.object({
  submissionId: z.string().max(36).uuid(),
  values: z.record(z.string(), z.unknown()).superRefine(customFieldLimits),
})

export type UpdateLeadContactInput = z.infer<typeof updateLeadContactSchema>
export type UpdateCustomFieldValuesInput = z.infer<typeof updateCustomFieldValuesSchema>
