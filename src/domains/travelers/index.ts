/**
 * Travelers domain — in reserve.
 *
 * The `public.travelers` table is live and used by the submission RPC
 * (find-or-create by agency_id + email). This TypeScript layer holds a
 * starter schema, query keys, and basic read repository functions for
 * the future "viajantes" area in the authenticated app.
 *
 * No UI, server actions, or writes are wired up yet. Consumers should
 * only depend on these modules once a feature flag or product spec
 * activates the area.
 */
export * from "./schemas/traveler"
export * from "./queryKeys"
