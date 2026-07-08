import { z } from "zod"

export const PHONE_CHARS_REGEX = /^[\d+\-\s()]+$/

export const CUSTOM_FIELD_KEY_REGEX = /^[\p{L}\p{N}_.-]{1,64}$/u
export const CUSTOM_FIELD_MAX_KEYS = 50
export const CUSTOM_FIELD_MAX_CHARS = 102_400

export function customFieldLimits(value: Record<string, unknown>, ctx: z.RefinementCtx): void {
  const keys = Object.keys(value)
  if (keys.length > CUSTOM_FIELD_MAX_KEYS) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Limite de 50 respostas excedido.",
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
  let serialized: string
  try {
    serialized = JSON.stringify(value)
  } catch {
    // JSON.stringify throws RangeError on deeply nested or circular
    // input. Without this guard the throw escapes the Zod parse and
    // crashes the action with an unhandled exception before the size
    // check can run. Surface it as a validation issue instead.
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Conteúdo dos campos é inválido.",
      path: [],
    })
    return
  }
  if (serialized.length > CUSTOM_FIELD_MAX_CHARS) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Conteúdo dos campos excede o limite.",
      path: [],
    })
  }
}
