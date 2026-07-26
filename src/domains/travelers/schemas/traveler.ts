import { z } from "zod"

export const travelerSchema = z.object({
  id: z.string().max(36).uuid(),
  agencyId: z.string().max(36).uuid(),
  fullName: z.string().max(120),
  email: z.string().max(255).email(),
  phone: z.string().max(20),
})
