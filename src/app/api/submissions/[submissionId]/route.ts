import { NextResponse } from "next/server"
import { createClient } from "@/integrations/supabase/server"
import { selectFormFieldsByTrip } from "@/domains/trips/repositories/form-fields"
import { selectSubmissionById } from "@/domains/leads/repositories/submissions"
import { selectSubmissionsByTraveler } from "@/domains/leads/repositories/submissions"
import { selectStatusHistory } from "@/domains/leads/repositories/status-history"

/**
 * PostgREST / Supabase error codes worth distinguishing at the HTTP
 * boundary. Everything else collapses to 500 so we don't leak infra
 * details to the client.
 */
const PG_FORBIDDEN = new Set(["42501", "PGRST302"])
const PG_NOT_FOUND = new Set(["PGRST116", "P0002"])

function classifyError(err: unknown): { status: number; code: string } {
  const code = (err as { code?: string } | null)?.code
  if (code && PG_FORBIDDEN.has(code)) {
    return { status: 403, code: "forbidden" }
  }
  if (code && PG_NOT_FOUND.has(code)) {
    return { status: 404, code: "not_found" }
  }
  return { status: 500, code: "internal" }
}

export async function GET(_req: Request, { params }: { params: Promise<{ submissionId: string }> }) {
  const { submissionId } = await params
  const supabase = await createClient()
  const { data: claims } = await supabase.auth.getClaims()
  if (!claims?.claims) return NextResponse.json({ error: "unauthenticated" }, { status: 401 })

  try {
    const submission = await selectSubmissionById(submissionId)
    const [others, history, formFieldsRows] = await Promise.all([
      selectSubmissionsByTraveler(submission.traveler_id, submission.trip_group_id),
      selectStatusHistory(submissionId),
      selectFormFieldsByTrip(submission.trip_group_id),
    ])
    const formFields = formFieldsRows.map((f) => ({
      id: f.id,
      label: f.label,
      type: f.type,
      options: f.options ?? null,
    }))
    return NextResponse.json({ submission, others, history, formFields })
  } catch (err) {
    const { status, code } = classifyError(err)
    if (status >= 500) console.error("[api/submissions] failed", err)
    return NextResponse.json({ error: code }, { status })
  }
}
