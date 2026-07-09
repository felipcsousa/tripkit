import { submissionStatusEnum, type SubmissionStatus } from "../schemas/submission"
import type { LeadNoteRow } from "../repositories/lead-notes"
import type { StatusHistoryRow } from "../repositories/status-history"

export type { StatusHistoryRow } from "../repositories/status-history"

export type ActivityEntry =
  | {
      kind: "note"
      id: string
      body: string
      authorName: string | null
      createdAt: string
    }
  | {
      kind: "transition"
      id: string
      fromStatus: SubmissionStatus | null
      toStatus: SubmissionStatus
      changedAt: string
      changedByName: string | null
      metadata: Record<string, unknown> | null
    }

const SUBMISSION_STATUSES = new Set<string>(submissionStatusEnum.options)

function isSubmissionStatus(value: string): value is SubmissionStatus {
  return SUBMISSION_STATUSES.has(value)
}

export interface MergeActivityResult {
  entries: ActivityEntry[]
  warnings: string[]
}

export function mergeActivity(
  notes: LeadNoteRow[],
  history: StatusHistoryRow[],
  authorLookup: (userId: string) => string | null,
): MergeActivityResult {
  const warnings: string[] = []
  const noteEntries: ActivityEntry[] = notes.map((n) => ({
    kind: "note" as const,
    id: n.id,
    body: n.body,
    authorName: n.author_user_id ? authorLookup(n.author_user_id) : null,
    createdAt: n.created_at,
  }))
  const transitionEntries: ActivityEntry[] = history.map((h) => {
    if (!isSubmissionStatus(h.to_status)) {
      warnings.push(`Invalid to_status "${h.to_status}" in history row ${h.id}`)
    }
    return {
      kind: "transition" as const,
      id: h.id,
      fromStatus: h.from_status && isSubmissionStatus(h.from_status) ? h.from_status : null,
      toStatus: isSubmissionStatus(h.to_status) ? h.to_status : "new",
      changedAt: h.changed_at,
      changedByName: h.changed_by_user_id ? authorLookup(h.changed_by_user_id) : null,
      metadata: h.metadata,
    }
  })
  const entries = [...noteEntries, ...transitionEntries].sort((a, b) => {
    const aTs = a.kind === "note" ? a.createdAt : a.changedAt
    const bTs = b.kind === "note" ? b.createdAt : b.changedAt
    if (aTs === bTs) {
      if (a.kind === "note" && b.kind === "transition") return -1
      if (a.kind === "transition" && b.kind === "note") return 1
      return 0
    }
    return bTs > aTs ? 1 : bTs < aTs ? -1 : 0
  })
  return { entries, warnings }
}

export function findStatusSince(
  history: StatusHistoryRow[],
  currentStatus: SubmissionStatus | undefined,
  fallback: string | null,
): string | null {
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i].to_status === currentStatus) return history[i].changed_at
  }
  return fallback
}

/**
 * Extract the closed value (in cents) from the most recent transition
 * to `won` in `submission_status_history`. The closed value lives in
 * `metadata.closed_value_cents` per the `WonTransitionMetadata` schema
 * (`schemas/submission.ts` → `STATUS_EXTRAS`) and is the source of
 * truth for the value the lead was won at — there is no first-class
 * `closed_value_cents` column on `trip_submissions`, the
 * `PaymentPlanBundle`, or the form.
 *
 * Returns `null` when:
 *   - no transition to `won` exists,
 *   - the most recent `won` row has no `metadata`,
 *   - the metadata lacks a finite positive number under
 *     `closed_value_cents`.
 *
 * Only the `to_status === 'won'` rows are honored, even when other
 * transitions happen to carry the key — the helper is semantically
 * tied to "the lead was actually won with this value".
 *
 * Used by the submissions drawer to derive `totalCents` for the
 * inline create-later payment-plan CTA on an already-won lead.
 *
 * Input order: the `selectStatusHistory` repository returns history in
 * `changed_at DESC` order (newest first, index 0 = newest). The helper
 * iterates from index 0 so the first `to_status === "won"` match is
 * the most recent one. If a future caller passes ASC-ordered history,
 * the helper will still pick a single "won" row deterministically — it
 * just won't necessarily be the most recent in time, which is fine
 * because callers must respect the repository contract.
 */
export function findClosedValueFromHistory(
  history: StatusHistoryRow[]
): number | null {
  for (let i = 0; i < history.length; i++) {
    const row = history[i]
    if (!row) continue
    if (row.to_status !== "won") continue
    const metadata = row.metadata
    if (!metadata || typeof metadata !== "object") return null
    const raw = (metadata as Record<string, unknown>).closed_value_cents
    if (typeof raw !== "number") return null
    if (!Number.isFinite(raw)) return null
    if (raw <= 0) return null
    return raw
  }
  return null
}
