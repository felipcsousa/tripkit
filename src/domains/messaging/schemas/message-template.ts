import { z } from "zod"
import { validateTemplateBody } from "../services/template-context"

export const messageTemplateInputSchema = z
  .object({
    name: z.string().max(120).min(1),
    description: z.string().max(280).optional(),
    category: z.string().max(60).min(1),
    context: z.enum(["lead", "cobranca"]),
    body: z.string().max(4096).min(1),
    channel: z.literal("whatsapp"),
  })
  .superRefine((data, ctx) => {
    const result = validateTemplateBody(data.context, data.body)
    if (!result.ok) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["body"],
        message: `variáveis não permitidas neste contexto: ${result.unknownVariables.join(", ")}`,
      })
    }
  })

export type MessageTemplateInput = z.infer<typeof messageTemplateInputSchema>
