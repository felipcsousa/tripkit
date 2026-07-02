import { z } from "zod"

/**
 * Save-time validation contract for a template variable definition.
 *
 * SECURITY: `.max()` is chained BEFORE `.regex()` on the name so an
 * oversized/malicious input fails fast and never reaches the regex engine
 * (ReDoS hardening — same rule that bit us in PR #25). Option cardinality
 * is capped to bound the enum allowlist.
 *
 * `options` is permitted only for `type: "enum"`. Any other type with
 * an `options` field is rejected so silently-ignored arrays cannot
 * sneak past save and confuse a renderer later.
 */
export const variableSchema = z
  .object({
    name: z.string().max(60).regex(/^[a-zA-Z_]\w*$/),
    type: z.enum(["string", "number", "date", "boolean", "enum", "list"]),
    options: z.array(z.string().max(100)).max(50).optional(),
  })
  .refine((v) => v.type !== "enum" || (v.options !== undefined && v.options.length > 0), {
    message: "enum requires at least one option",
    path: ["options"],
  })
  .refine(
    (v) => v.type === "enum" || v.options === undefined,
    {
      message: "options is only valid for enum type",
      path: ["options"],
    }
  )

export type VariableInput = z.infer<typeof variableSchema>
