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
  name: z.string().min(2, { message: "Informe um nome com pelo menos 2 caracteres." }).max(120),
  destination: z.string().min(2, { message: "Informe um destino com pelo menos 2 caracteres." }).max(120),
  departureDate: z.coerce.date({ message: "Informe uma data de ida válida." }),
  returnDate: z.coerce.date({ message: "Informe uma data de volta válida." }),
  totalSpots: z.number().int().min(1, { message: "Informe pelo menos 1 vaga." }).max(9999),
  pricePerPersonCents: z.number().int().min(1, { message: "Informe um valor por pessoa maior que zero." }),
}).refine((d) => d.returnDate >= d.departureDate, {
  message: "A volta precisa ser no mesmo dia ou depois da ida.",
  path: ["returnDate"],
})

export const updateTripGroupSchema = z.object({
  id: z.string().max(36).uuid(),
  name: z.string().min(2, { message: "Informe um nome com pelo menos 2 caracteres." }).max(120).optional(),
  destination: z.string().min(2, { message: "Informe um destino com pelo menos 2 caracteres." }).max(120).optional(),
  departureDate: z.coerce.date({ message: "Informe uma data de ida válida." }).optional(),
  returnDate: z.coerce.date({ message: "Informe uma data de volta válida." }).optional(),
  totalSpots: z.number().int().min(1, { message: "Informe pelo menos 1 vaga." }).max(9999).optional(),
  // Pricing is optional on the form (operator can clear it), so the schema
  // allows 0 here. The form label omits the required asterisk — keep them
  // honest by accepting any non-negative integer.
  pricePerPersonCents: z.number().int().min(0).optional(),
  coverImageUrl: z
    .string()
    .max(2000)
    .url()
    .refine(
      (url) => {
        try {
          const p = new URL(url).protocol
          return p === "http:" || p === "https:"
        } catch {
          return false
        }
      },
      { message: "A URL precisa começar com http:// ou https://." }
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
    message: "A volta precisa ser no mesmo dia ou depois da ida.",
    path: ["returnDate"],
  }
)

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
  // Fail-fast .max(36) before .uuid(): this cursor is interpolated into a
  // PostgREST `.or()` filter (see repositories/trip-groups.ts). Capping the
  // length bounds the regex engine on attacker-supplied input per AGENTS.md.
  id: z.string().max(36).uuid(),
})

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
