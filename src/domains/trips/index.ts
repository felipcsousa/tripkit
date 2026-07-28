export * from "./schemas/trip-group"
export * from "./schemas/form-field"
export type { TripGroupRow, FormFieldRow, TripWithAgency, PublicTripGroupRow } from "./types"
export { publicTripHref } from "./urls"
export type { FormFieldValue } from "./form-field-value"
export {
  formFieldInputId,
  formFieldHelpId,
  formFieldErrorId,
} from "./form-field-value"
export type { PublicTripGroup } from "./services/public-form"
// Pure policy helpers (no server-only side effects) — safe to
// re-export from the client-safe barrel. Server-side services
// live behind `@/domains/trips/services/*` and must not be
// re-exported here.
export {
  TRIP_STATUSES_ALLOWING_MANUAL_LEAD,
  TRIP_STATUS_NEXT_STEPS,
  TRIP_STATUS_SHOW_SHARE_LINK,
  isManualLeadAllowed,
  type AllowedManualLeadStatus,
  type TripGroupAccessResult,
} from "./policy"
export { TYPE_LABEL } from "./labels"
