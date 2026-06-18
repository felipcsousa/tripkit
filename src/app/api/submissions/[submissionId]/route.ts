import { NextResponse } from "next/server"
import { createClient } from "@/integrations/supabase/server"
import {
  getSubmission,
  getOtherSubmissionsForTraveler,
  getStatusHistory,
} from "@/domains/leads/services/submissions"
import { selectFormFieldsByTrip } from "@/domains/trips/repositories/form-fields"

export async function GET(_req: Request, { params }: { params: Promise<{ submissionId: string }> }) {
  const { submissionId } = await params
  const supabase = await createClient()
  const { data: claims } = await supabase.auth.getClaims()
  if (!claims?.claims) return NextResponse.json({ error: "unauthenticated" }, { status: 401 })

  try {
    const submission = await getSubmission(submissionId)
    const [others, history, formFieldsRows] = await Promise.all([
      getOtherSubmissionsForTraveler(submission.traveler_id, submission.trip_group_id),
      getStatusHistory(submissionId),
      selectFormFieldsByTrip(submission.trip_group_id),
    ])
    const formFields = formFieldsRows.map((f) => ({
      id: f.id,
      label: f.label,
      type: f.type,
      options: f.options ?? null,
    }))
    return NextResponse.json({ submission, others, history, formFields })
  } catch {
    return NextResponse.json({ error: "not_found" }, { status: 404 })
  }
}
