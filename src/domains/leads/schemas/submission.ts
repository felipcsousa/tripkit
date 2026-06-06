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

/**
 * Hard limits for bulk submission status updates:
 * - At least 1 id (no-op bulk operations are rejected up front).
 * - At most 200 ids per call to keep a single RPC bounded; the UI is
 *   expected to page through larger selections.
 * - tripId and toStatus must be sane before we touch the database.
 */
export const bulkUpdateSubmissionStatusSchema = z.object({
  tripId: z.string().uuid(),
  toStatus: submissionStatusEnum,
  submissionIds: z.array(z.string().uuid()).min(1).max(200),
})
export type BulkUpdateSubmissionStatusInput = z.infer<typeof bulkUpdateSubmissionStatusSchema>
