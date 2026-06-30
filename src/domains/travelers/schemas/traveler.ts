import { z } from "zod"

export const travelerSchema = z.object({
  id: z.string().uuid().max(36),
  agencyId: z.string().uuid().max(36),
  fullName: z.string().max(120),
  email: z.string().max(255).email(),
  phone: z.string().max(20),
})
