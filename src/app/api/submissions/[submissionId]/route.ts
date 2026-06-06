import { NextResponse } from "next/server"
import { createClient } from "@/integrations/supabase/server"
import {
  getSubmission,
  getOtherSubmissionsForTraveler,
  getStatusHistory,
} from "@/domains/leads/services/submissions"

export async function GET(_req: Request, { params }: { params: Promise<{ submissionId: string }> }) {
  const { submissionId } = await params
  const supabase = await createClient()
  const { data: claims } = await supabase.auth.getClaims()
  if (!claims?.claims) return NextResponse.json({ error: "unauthenticated" }, { status: 401 })

  try {
    const submission = await getSubmission(submissionId)
    const [others, history] = await Promise.all([
      getOtherSubmissionsForTraveler(submission.traveler_id, submission.trip_group_id),
      getStatusHistory(submissionId),
    ])
    return NextResponse.json({ submission, others, history })
  } catch {
    return NextResponse.json({ error: "not_found" }, { status: 404 })
  }
}
