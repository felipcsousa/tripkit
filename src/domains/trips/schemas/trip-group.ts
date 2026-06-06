import { z } from "zod"

export const tripGroupStatusSchema = z.enum([
  "draft",
  "capturing",
  "negotiating",
  "attention",
  "confirmed",
  "closed",
])
export type TripGroupStatus = z.infer<typeof tripGroupStatusSchema>

export const createTripGroupSchema = z.object({
  name: z.string().min(2).max(120),
  destination: z.string().min(2).max(120),
  departureDate: z.coerce.date(),
  returnDate: z.coerce.date(),
  totalSpots: z.number().int().min(1).max(9999),
  pricePerPersonCents: z.number().int().min(1),
}).refine((d) => d.returnDate >= d.departureDate, {
  message: "Data de volta deve ser depois da data de ida.",
  path: ["returnDate"],
})

export const updateTripGroupSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(2).max(120).optional(),
  destination: z.string().min(2).max(120).optional(),
  departureDate: z.coerce.date().optional(),
  returnDate: z.coerce.date().optional(),
  totalSpots: z.number().int().min(1).max(9999).optional(),
  pricePerPersonCents: z.number().int().min(1).optional(),
  coverImageUrl: z
    .string()
    .url()
    .max(2000)
    .refine(
      (url) => {
        try {
          const p = new URL(url).protocol
          return p === "http:" || p === "https:"
        } catch {
          return false
        }
      },
      { message: "URL deve usar protocolo http ou https." }
    )
    .nullable()
    .optional(),
  publicDescription: z.string().max(2000).nullable().optional(),
  interestDeadline: z.coerce.date().nullable().optional(),
}).refine(
  (d) => {
    if (!d.departureDate || !d.returnDate) return true
    return d.returnDate >= d.departureDate
  },
  {
    message: "Data de volta deve ser igual ou posterior à data de ida.",
    path: ["returnDate"],
  }
)

export const publishTripGroupSchema = createTripGroupSchema.extend({
  slug: z
    .string()
    .min(2)
    .max(120)
    .regex(
      /^[a-z0-9-]+$/,
      "Slug deve conter apenas letras minúsculas, números e hífens."
    ),
})

/**
 * Cursor used to paginate `selectTripGroupsByAgency`. The cursor is
 * interpolated into a PostgREST `.or()` filter, so the values MUST be
 * validated as plain date / uuid strings — anything else risks breaking
 * the query or being smuggled into a filter expression.
 */
export const tripGroupCursorSchema = z.object({
  departureDate: z
    .string()
    .max(10)
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida."),
  id: z.string().uuid(),
})
export type TripGroupCursor = z.infer<typeof tripGroupCursorSchema>

export function tripGroupStatusLabel(status: TripGroupStatus): string {
  return {
    draft: "Rascunho",
    capturing: "Captando",
    negotiating: "Em negociação",
    attention: "Atenção",
    confirmed: "Confirmada",
    closed: "Encerrada",
  }[status]
}
