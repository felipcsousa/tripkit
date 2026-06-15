import { z } from "zod"

const submissionStatusEnum = z.enum(["new", "contacted", "negotiating", "won", "lost"])

const publicSubmissionSchema = z.object({
  full_name: z.string().min(2).max(120),
  email: z.string().email().max(255),
  phone: z.string().min(8).max(20),
  party_size: z.number().int().min(1).max(99).default(1),
  notes: z.string().max(1000).optional(),
})

export const publicSubmissionPayloadSchema = z.object({
  fixed: publicSubmissionSchema,
  custom: z.record(z.string(), z.unknown()).default({}),
})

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
