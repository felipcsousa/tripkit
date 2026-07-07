import { z } from "zod"
import { STATUS_EXTRAS, type LossReason, type StatusExtrasKey } from "./status-extras"

const submissionStatusEnum = z.enum(["new", "contacted", "negotiating", "won", "lost"])

export type SubmissionStatus = z.infer<typeof submissionStatusEnum>

export type WonTransitionMetadata = {
  closed_value_cents: number
}

export type LostTransitionMetadata = {
  loss_reason: LossReason
}

export type TerminalTransitionMetadata = WonTransitionMetadata | LostTransitionMetadata

const publicSubmissionSchema = z.object({
  full_name: z.string().min(2).max(120),
  email: z.string().max(255).email(),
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
 * Permissive shape for status-transition metadata. Specific field
 * validation (required closed_value_cents for "won", etc.) is enforced
 * per-status via `validateStatusMetadata` against STATUS_EXTRAS, not
 * here — this schema only guarantees a JSON object so the bulk action
 * can accept arbitrary caller-supplied metadata before the strict
 * status-specific parse runs.
 */
export const statusTransitionMetadataSchema = z.record(z.string(), z.unknown()).default({})

/**
 * Hard cap on bulk selection size. Matches the Zod `.max(BULK_SELECTION_MAX)`
 * below and the RPC's defense-in-depth bound of 1000
 * (`bulk_transition_submission_status`). Exported so UI components can stay
 * in sync with the schema without a magic number.
 */
export const BULK_SELECTION_MAX = 200

/**
 * Hard limits for bulk submission status updates:
 * - At least 1 id (no-op bulk operations are rejected up front).
 * - At most BULK_SELECTION_MAX ids per call to keep a single RPC bounded;
 *   the UI is expected to page through larger selections.
 * - tripId and toStatus must be sane before we touch the database.
 * - metadata defaults to {}; per-status shape validation happens in
 *   the action via `validateStatusMetadata`.
 */
export const bulkUpdateSubmissionStatusSchema = z.object({
  tripId: z.string().uuid(),
  toStatus: submissionStatusEnum,
  submissionIds: z.array(z.string().uuid()).min(1).max(BULK_SELECTION_MAX),
  metadata: statusTransitionMetadataSchema,
})

/**
 * Validates metadata against the schema for the SPECIFIC target status.
 * Not a union — cross-status fields are rejected (each STATUS_EXTRAS
 * schema is `.strict()`). Returns the parsed metadata or throws ZodError
 * on a shape mismatch / missing required field.
 */
function isStatusExtrasKey(key: string): key is StatusExtrasKey {
  return key in STATUS_EXTRAS
}

export function validateStatusMetadata(
  toStatus: "won",
  metadata: unknown
): WonTransitionMetadata
export function validateStatusMetadata(
  toStatus: "lost",
  metadata: unknown
): LostTransitionMetadata
export function validateStatusMetadata(
  toStatus: string,
  metadata: unknown
): Record<string, unknown>
export function validateStatusMetadata(
  toStatus: string,
  metadata: unknown
): Record<string, unknown> {
  if (!isStatusExtrasKey(toStatus)) throw new Error(`Unknown status: ${toStatus}`)
  return STATUS_EXTRAS[toStatus].parse(metadata) as Record<string, unknown>
}

export const SubmissionListItemSchema = z.object({
  id: z.string().uuid().max(64),
  tripGroupId: z.string().uuid().max(64),
  tripName: z.string().max(200),
  tripSlug: z.string().max(120),
  status: submissionStatusEnum,
  partySize: z.number().int().min(1).max(50),
  // Accept both `Z` (tests) and `+HH:MM` (Supabase production values
  // like `2026-06-24T11:51:59.309347+00:00`). Without `{ offset: true }`
  // the schema silently drops every real submission and the Submissões
  // panel renders the empty state. `.max(40)` is chained BEFORE the
  // format check per AGENTS.md (defensive cap to fail fast on
  // oversized input and prevent ReDoS on the regex underneath
  // `.datetime({ offset: true })`).
  submittedAt: z.string().max(40).datetime({ offset: true }),
  // Tightened from `z.string().max(40)` to match the SubmissionRow.source
  // enum — anything else is a contract mismatch worth rejecting.
  source: z.enum(["public_form", "manual"]),
})

export type SubmissionListItem = z.infer<typeof SubmissionListItemSchema>
