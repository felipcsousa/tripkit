import type { TripGroupRow } from "./types"

/**
 * Pure helpers and constants for trip groups. No server-only imports —
 * safe to import from client components.
 */
export const TRIP_STATUSES_ALLOWING_MANUAL_LEAD = [
  "draft",
  "capturing",
  "negotiating",
  "attention",
  "confirmed",
] as const

export type AllowedManualLeadStatus = (typeof TRIP_STATUSES_ALLOWING_MANUAL_LEAD)[number]

export function isManualLeadAllowed(status: string): status is AllowedManualLeadStatus {
  return (TRIP_STATUSES_ALLOWING_MANUAL_LEAD as readonly string[]).includes(status)
}

export type TripGroupAccessResult =
  | { ok: true; trip: TripGroupRow & { agencies: { slug: string } }; allowsManualLead: boolean }
  | { ok: false; reason: "not_found" | "cross_agency" | "closed" }
