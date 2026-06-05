import { z } from "zod"

export const formFieldTypeSchema = z.enum([
  "short_text",
  "long_text",
  "email",
  "phone",
  "number",
  "date",
  "single_choice",
  "multi_choice",
])
export type FormFieldType = z.infer<typeof formFieldTypeSchema>

export const formFieldOptionSchema = z.object({
  value: z.string().min(1).max(120),
  label: z.string().min(1).max(200),
})

const formFieldBaseSchema = z.object({
  tripGroupId: z.string().uuid(),
  type: formFieldTypeSchema,
  label: z.string().min(1).max(200),
  placeholder: z.string().max(200).nullable().optional(),
  helpText: z.string().max(500).nullable().optional(),
  isRequired: z.boolean().default(false),
  sortOrder: z.number().int().min(0),
  options: z.array(formFieldOptionSchema).max(50).nullable().optional(),
})

export const createFormFieldSchema = formFieldBaseSchema.refine(
  (d) =>
    d.type === "single_choice" || d.type === "multi_choice"
      ? Array.isArray(d.options) && d.options.length >= 1
      : true,
  { message: "Campos de escolha precisam de ao menos uma opção.", path: ["options"] }
)

export const updateFormFieldSchema = formFieldBaseSchema.partial().extend({
  id: z.string().uuid(),
})

export const reorderFormFieldsSchema = z.object({
  tripGroupId: z.string().uuid(),
  orderedIds: z.array(z.string().uuid()).min(1).max(50),
})
