/**
 * UI-facing types for the /receivables surface.
 *
 * These types live next to the components that consume them so the
 * receivables pages do not import UI-shaped projections out of the
 * payments domain's repository layer. Repository returns stay server-
 * only row shapes; the page-level adapter translates them into the UI
 * types declared here.
 */

/**
 * The shape `WonWithoutPlanPanel` renders for each pending lead:
 * `travelers.full_name` + `trip_groups.name` + the `trip_group_id`
 * the "Criar plano" button deep-links into. Mirrors the trimmed
 * projection the `selectWonSubmissionsWithoutActivePlan` repository
 * returns so the page can pass rows through after the agency filter
 * without a per-row adapter.
 */
export interface WonWithoutPlanLead {
  id: string
  trip_group_id: string
  submitted_at: string
  travelers: { full_name: string }
  trip_groups: { name: string }
}