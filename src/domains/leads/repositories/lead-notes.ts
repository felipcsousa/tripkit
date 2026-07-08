import "server-only"
import { createClient } from "@/integrations/supabase/server"

export interface LeadNoteRow {
  id: string
  submission_id: string
  author_user_id: string | null
  body: string
  created_at: string
  updated_at: string
}

export async function selectNotesBySubmission(submissionId: string): Promise<LeadNoteRow[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("lead_notes")
    .select("*")
    .eq("submission_id", submissionId)
    .order("created_at", { ascending: false })
  if (error) throw error
  return (data ?? []) as LeadNoteRow[]
}

export async function insertLeadNote(
  submissionId: string,
  authorUserId: string,
  body: string,
): Promise<LeadNoteRow> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("lead_notes")
    .insert({ submission_id: submissionId, author_user_id: authorUserId, body })
    .select("*")
    .single()
  if (error) throw error
  return data as LeadNoteRow
}

/**
 * Note-scoped ownership gate used by updateLeadNoteAction and
 * deleteLeadNoteAction. Notes don't carry a direct trip_group_id, so
 * the gate joins lead_notes → trip_submissions → trip_groups in a
 * single query and returns a discriminated union so callers don't
 * need a second round-trip or a separate null-check.
 *
 * - `not_found`: the note id does not exist (or RLS hid it).
 * - `cross_agency`: the note exists but its submission's parent
 *   trip_group belongs to a different agency than `agencyId`.
 * - `ok`: the note is owned by the agency; carries the submissionId
 *   and tripGroupId the caller needs for cache invalidation.
 *
 * RLS remains the backstop for the underlying writes; this JS check
 * is just for the user-facing error.
 */
export type NoteOwnership =
  | { kind: "not_found" }
  | { kind: "cross_agency" }
  | { kind: "ok"; submissionId: string; tripGroupId: string; travelerId?: string }

export async function selectNoteOwnership(
  noteId: string,
  agencyId: string,
): Promise<NoteOwnership> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("lead_notes")
    .select(
      "id, submission_id, trip_submissions!inner(trip_group_id, trip_groups!inner(agency_id))",
    )
    .eq("id", noteId)
    .maybeSingle()
  if (error) throw error
  if (!data) return { kind: "not_found" }
  const row = data as unknown as {
    id: string
    submission_id: string
    trip_submissions: {
      trip_group_id: string
      trip_groups: { agency_id: string }
    }
  }
  if (row.trip_submissions.trip_groups.agency_id !== agencyId) {
    return { kind: "cross_agency" }
  }
  return {
    kind: "ok",
    submissionId: row.submission_id,
    tripGroupId: row.trip_submissions.trip_group_id,
  }
}

export async function updateLeadNote(noteId: string, body: string): Promise<LeadNoteRow> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("lead_notes")
    .update({ body })
    .eq("id", noteId)
    .select("*")
    .single()
  if (error) throw error
  return data as LeadNoteRow
}

export async function deleteLeadNote(noteId: string): Promise<void> {
  const supabase = await createClient()
  const { error } = await supabase.from("lead_notes").delete().eq("id", noteId)
  if (error) throw error
}
