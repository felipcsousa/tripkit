// src/domains/agencies/index.ts
// Public surface: schemas, types, pure helpers.
// Server actions: import from "@/domains/agencies/actions".
// Repositories: never import directly from outside the domain.

export {
  hexColorSchema,
  accentSchema,
  logoSchema,
  messagesSchema,
  publicBrandingSchema,
  accentStyle,
} from "./schemas/branding"

export type {
  Accent,
  Logo,
  Messages,
  PublicBranding,
} from "./schemas/branding"

export {
  computeAccentForeground,
  contrastRatio,
  isLowContrastPair,
  relativeLuminance,
} from "./services/contrast"

export {
  defaultSuccessMessage,
  defaultClosedMessage,
  defaultDeadlinePassedMessage,
  resolveMessage,
} from "./services/message-defaults"

export type { MessageKey } from "./services/message-defaults"

export { normalizePublicBranding } from "./services/normalize-branding"
