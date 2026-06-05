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

export const updateTripGroupSchema = createTripGroupSchema.partial().extend({
  coverImageUrl: z.string().url().max(2000).nullable().optional(),
  publicDescription: z.string().max(2000).nullable().optional(),
  interestDeadline: z.coerce.date().nullable().optional(),
})

export const publishTripGroupSchema = createTripGroupSchema.extend({
  slug: z.string().min(2).max(120),
})
