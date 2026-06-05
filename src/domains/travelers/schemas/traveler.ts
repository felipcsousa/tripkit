import { z } from "zod"

export const travelerSchema = z.object({
  id: z.string().uuid(),
  agencyId: z.string().uuid(),
  fullName: z.string(),
  email: z.string().email(),
  phone: z.string(),
})

export const publicSubmissionSchema = z.object({
  full_name: z.string().min(2).max(120),
  email: z.string().email().max(255),
  phone: z.string().min(8).max(20),
  party_size: z.number().int().min(1).max(99).default(1),
  notes: z.string().max(1000).optional(),
})
