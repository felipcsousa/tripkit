import "server-only"
import { createClient } from "@/integrations/supabase/server"

export interface StatusHistoryRow {
  id: string
  submission_id: string
  from_status: string | null
  to_status: string
  changed_by_user_id: string | null
  changed_at: string
}

export async function selectStatusHistory(submissionId: string): Promise<StatusHistoryRow[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("submission_status_history")
    .select("*")
    .eq("submission_id", submissionId)
    .order("changed_at", { ascending: false })
  if (error) throw error
  return (data ?? []) as StatusHistoryRow[]
}
