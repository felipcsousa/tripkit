/**
 * Client-safe row types for the trips domain.
 *
 * The actual queries and data-access live in `repositories/`, which is
 * `import "server-only"`. These row interfaces are the public surface
 * for props typing in client components that receive the row data from
 * a server component (e.g. `PublicInterestForm`).
 *
 * They are intentionally kept in a separate file from the repository
 * functions so the boundary is explicit: importing the type alone does
 * not pull the Supabase client into a client bundle.
 */

import type { FormFieldType } from "./schemas/form-field"

export interface TripGroupRow {
  id: string
  agency_id: string
  name: string
  destination: string
  departure_date: string
  return_date: string
  total_spots: number
  price_per_person_cents: number
  currency: string
  status:
    | "draft"
    | "capturing"
    | "negotiating"
    | "attention"
    | "confirmed"
    | "closed"
  slug: string
  cover_image_url: string | null
  public_description: string | null
  interest_deadline: string | null
  deleted_at: string | null
  created_at: string
  updated_at: string
}

export interface FormFieldRow {
  id: string
  trip_group_id: string
  type: FormFieldType
  label: string
  placeholder: string | null
  help_text: string | null
  is_required: boolean
  sort_order: number
  options: { value: string; label: string }[] | null
  deleted_at: string | null
  created_at: string
  updated_at: string
}

/**
 * `TripGroupRow` joined with its agency slug. Used by client/server
 * components that need to build the public trip URL.
 */
export type TripWithAgency = TripGroupRow & { agencies?: { slug: string } }