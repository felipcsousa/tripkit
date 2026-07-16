/**
 * Travelers domain — customer directory (v1) and legacy single-traveler reads.
 */
export * from "./schemas/traveler"
export * from "./schemas/customer"
export * from "./queryKeys"
export * from "./customer-status"
export {
  deriveCustomerNextAction,
  pickNewestWonWithoutActivePlan,
  pickFollowUpSubmission,
  type CustomerNextAction,
  type CustomerNextActionKind,
  type CustomerNextActionInput,
} from "./services/customer-next-action"
export {
  pickActiveTrip,
  type ActiveTripWindow,
} from "./services/customer-active-trip"
