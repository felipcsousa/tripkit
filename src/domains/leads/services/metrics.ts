import "server-only"
// TODO(caching): Cross-request caching via `unstable_cache` was removed because
// the underlying repository calls `createClient()`, which reads Next.js
// `cookies()` — a dynamic data source forbidden inside cached scopes (Next.js
// 16). The Supabase view query is already indexed and fast at v1 volumes, and
// page-level `revalidatePath` in the status-change action keeps the dashboard
// fresh on writes. If a proper cache layer is needed later, prefer either a
// process-local `Map` with TTL (good enough for a single Node instance) or a
// Redis-backed cache wired through the repositories.
import { selectAgencyCurrentState, selectTripCurrentState } from "../repositories/current-state"
import { LOSS_REASON_VALUES, CONTACT_METHOD_VALUES } from "../schemas/status-extras"
import type { LossReason, ContactMethod } from "../schemas/status-extras"

export type { LossReason, ContactMethod }

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000

export interface AgencyMetrics {
  pipelineValueCents: number
  revenueLast30dCents: number
  conversionRate: number | null
  lossBreakdown: Array<{ reason: LossReason; count: number }>
  totalLeadsLast7d: number
}

// Reserved for Task 5.2 (trip-level metrics). Declared as a type so the
// public surface is stable; no runtime behavior is added without a test.
export type NowProvider = () => Date
const defaultNow: NowProvider = () => new Date()

export interface TripMetrics {
  funnel: Record<string, number>
  closedRevenueCents: number
  averageTicketCents: number | null
  pipelineQuotedCents: number
  bookingConfirmed: { confirmed: number; total: number } | null
  topContactMethod: { method: ContactMethod; count: number } | null
  topLossReason: { reason: LossReason; count: number } | null
}

function readNumber(metadata: Record<string, unknown> | null, key: string): number {
  if (!metadata) return 0
  const v = metadata[key]
  return typeof v === "number" && Number.isFinite(v) ? v : 0
}

function readBoolean(metadata: Record<string, unknown> | null, key: string): boolean {
  if (!metadata) return false
  const v = metadata[key]
  return typeof v === "boolean" ? v : false
}

function readLossReason(metadata: Record<string, unknown> | null): LossReason | null {
  if (!metadata) return null
  const v = metadata.loss_reason
  return typeof v === "string" && (LOSS_REASON_VALUES as readonly string[]).includes(v)
    ? (v as LossReason)
    : null
}

function readContactMethod(metadata: Record<string, unknown> | null): ContactMethod | null {
  if (!metadata) return null
  const v = metadata.contact_method
  return typeof v === "string" && (CONTACT_METHOD_VALUES as readonly string[]).includes(v)
    ? (v as ContactMethod)
    : null
}

export async function getAgencyMetrics(
  agencyId: string,
  nowProvider: NowProvider = defaultNow
): Promise<AgencyMetrics> {
  const rows = await selectAgencyCurrentState(agencyId)

  let pipelineValueCents = 0
  let revenueLast30dCents = 0
  const lossCounts = new Map<LossReason, number>()
  let wonLast30d = 0
  let totalLast30d = 0

  const now = nowProvider()
  const nowMs = now.getTime()
  const thirtyDaysAgoISO = new Date(nowMs - THIRTY_DAYS_MS).toISOString()

  for (const r of rows) {
    if (r.status === "negotiating") {
      pipelineValueCents += readNumber(r.metadata, "quoted_value_cents")
    }
    // Fall back to submitted_at when last_transition_at is null (legacy
    // data or orphan rows without status history).
    const transitionDate = r.last_transition_at ?? r.submitted_at
    if (transitionDate && transitionDate >= thirtyDaysAgoISO) {
      totalLast30d += 1
      if (r.status === "won") {
        wonLast30d += 1
        revenueLast30dCents += readNumber(r.metadata, "closed_value_cents")
      }
      if (r.status === "lost") {
        const reason = readLossReason(r.metadata)
        if (reason) lossCounts.set(reason, (lossCounts.get(reason) ?? 0) + 1)
      }
    }
  }

  const lossBreakdown = Array.from(lossCounts.entries())
    .map(([reason, count]) => ({ reason, count }))
    .sort((a, b) => b.count - a.count)

  // totalLeadsLast7d counts by CREATION date (submitted_at), not by
  // last transition — a 30-day-old lead touched today is not a "new lead".
  const sevenDaysAgo = new Date(nowMs - SEVEN_DAYS_MS).toISOString()
  const totalLeadsLast7d = rows.filter((r) => r.submitted_at >= sevenDaysAgo).length

  return {
    pipelineValueCents,
    revenueLast30dCents,
    conversionRate: totalLast30d > 0 ? wonLast30d / totalLast30d : null,
    lossBreakdown,
    totalLeadsLast7d,
  }
}

export async function getTripMetrics(tripGroupId: string): Promise<TripMetrics> {
  const rows = await selectTripCurrentState(tripGroupId)

  const funnel: Record<string, number> = {}
  let closedRevenueCents = 0
  const closedValues: number[] = []
  let pipelineQuotedCents = 0
  let bookingConfirmedCount = 0
  let bookingConfirmedTotal = 0
  const contactCounts = new Map<ContactMethod, number>()
  const lossCounts = new Map<LossReason, number>()

  for (const r of rows) {
    funnel[r.status] = (funnel[r.status] ?? 0) + 1
    if (r.status === "negotiating") {
      pipelineQuotedCents += readNumber(r.metadata, "quoted_value_cents")
    }
    if (r.status === "won") {
      const v = readNumber(r.metadata, "closed_value_cents")
      // closed_value_cents is REQUIRED for new won leads, but legacy data
      // without metadata reads as 0 — exclude zeros from the average to
      // avoid skewing the ticket down.
      if (v > 0) closedValues.push(v)
      closedRevenueCents += v
      bookingConfirmedTotal += 1
      if (readBoolean(r.metadata, "booking_confirmed")) bookingConfirmedCount += 1
    }
    if (r.status === "contacted") {
      const m = readContactMethod(r.metadata)
      if (m) contactCounts.set(m, (contactCounts.get(m) ?? 0) + 1)
    }
    if (r.status === "lost") {
      const reason = readLossReason(r.metadata)
      if (reason) lossCounts.set(reason, (lossCounts.get(reason) ?? 0) + 1)
    }
  }

  const topMethodEntry = Array.from(contactCounts.entries()).sort((a, b) => b[1] - a[1])[0]
  const topLossEntry = Array.from(lossCounts.entries()).sort((a, b) => b[1] - a[1])[0]

  return {
    funnel,
    closedRevenueCents,
    averageTicketCents:
      closedValues.length > 0
        ? Math.round(closedValues.reduce((a, b) => a + b, 0) / closedValues.length)
        : null,
    pipelineQuotedCents,
    bookingConfirmed: bookingConfirmedTotal > 0 ? { confirmed: bookingConfirmedCount, total: bookingConfirmedTotal } : null,
    topContactMethod: topMethodEntry ? { method: topMethodEntry[0], count: topMethodEntry[1] } : null,
    topLossReason: topLossEntry ? { reason: topLossEntry[0], count: topLossEntry[1] } : null,
  }
}
