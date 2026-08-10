import { z } from "zod"

export const customerPageOptionsSchema = z.object({
  search: z.string().max(120).optional(),
  offset: z.number().int().min(0).optional().default(0),
  pageSize: z.number().int().min(1).max(100).optional().default(25),
})

export const customerViewSchema = z.object({
  id: z.string().max(36).uuid(),
  fullName: z.string().max(120),
  email: z.string().max(255).email(),
  phone: z.string().max(20).regex(/^[\d\s+\-()]+$/, "Telefone invalido."),
  agencyId: z.string().max(36).uuid(),
  createdAt: z.string().max(40).datetime({ offset: true }),
  updatedAt: z.string().max(40).datetime({ offset: true }),
  submissionsCount: z.number().int().min(0),
  wonCount: z.number().int().min(0),
  lifetimeRevenueCents: z.number().int().min(0),
  lastActivityAt: z.string().max(40).datetime({ offset: true }).nullable(),
  status: z.enum(["novo", "recorrente", "em-viagem", "vip"]),
})

export const customerListViewSchema = customerViewSchema
  .omit({
    agencyId: true,
    createdAt: true,
    updatedAt: true,
    lifetimeRevenueCents: true,
  })
  .extend({
    href: z.string(),
    firstName: z.string().max(60),
    avatarInitial: z.string().max(1),
  })

export const customerDetailViewSchema = z.object({
  customer: customerViewSchema,
})

export type CustomerPageOptions = z.infer<typeof customerPageOptionsSchema>
export type CustomerView = z.infer<typeof customerViewSchema>
export type CustomerListView = z.infer<typeof customerListViewSchema>
export type CustomerDetailView = z.infer<typeof customerDetailViewSchema>

export type CustomerRow = {
  id: string
  agency_id: string
  full_name: string
  email: string
  phone: string
  created_at: string
  updated_at: string
}

export type CustomerAggregate = {
  traveler_id: string
  submissions_count: number
  won_count: number
  paid_revenue_cents: number
  last_activity_at: string | null
}

export type CustomersPageResult = {
  rows: CustomerView[]
  totalCount: number
  nextOffset: number | null
}
