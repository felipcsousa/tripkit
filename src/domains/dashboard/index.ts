export type {
  DashboardData,
  DashboardTrip,
  DashboardMetrics,
  DashboardDeepLinkTarget,
  DashboardDeepLinkTargets,
  NowProvider,
} from "./services/dashboard"
export { buildOnboardingSteps, type OnboardingStep } from "./onboarding"
export {
  buildOperationalOnboarding,
  type OperationalMilestone,
  type OperationalOnboardingState,
  type OperationalMilestoneEntry,
  type OperationalNextAction,
} from "./operational-onboarding"
