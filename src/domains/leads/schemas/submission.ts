import { z } from "zod"
import { publicSubmissionSchema } from "@/domains/travelers/schemas/traveler"

export const submissionStatusEnum = z.enum(["new", "contacted", "negotiating", "won", "lost"])
export type SubmissionStatus = z.infer<typeof submissionStatusEnum>

export const publicSubmissionPayloadSchema = z.object({
  fixed: publicSubmissionSchema,
  custom: z.record(z.string(), z.unknown()).default({}),
})

export type PublicSubmissionPayload = z.infer<typeof publicSubmissionPayloadSchema>

export const updateSubmissionStatusSchema = z.object({
  submissionId: z.string().uuid(),
  toStatus: submissionStatusEnum,
})
