import { NextResponse } from "next/server"
import { createClient } from "@/integrations/supabase/server"
import { selectFormFieldsByTrip } from "@/domains/trips/repositories/form-fields"
import {
  selectSubmissionForDrawer,
  selectSubmissionsByTraveler,
} from "@/domains/leads/repositories/submissions"
import { selectStatusHistory } from "@/domains/leads/repositories/status-history"
import { selectNotesBySubmission } from "@/domains/leads/repositories/lead-notes"
import { selectUserNamesByIds } from "@/domains/leads/repositories/profiles"
import { selectPaymentPlanBundleForSubmission } from "@/domains/payments/repositories/payment-plans"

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
    // `selectSubmissionForDrawer` joins `trip_groups!inner(agency_id)`
    // in one query; the embedded agency gate is the RLS backstop, and a
    // cross-agency id surfaces here as `.maybeSingle()` returning null
    // (404) or a PostgREST `42501` (403) classified below.
    const drawer = await selectSubmissionForDrawer(submissionId)
    if (!drawer) {
      return NextResponse.json({ error: "not_found" }, { status: 404 })
    }
    const { submission, agencyId } = drawer

    const [others, history, formFieldsRows, paymentPlan, notes] = await Promise.all([
      selectSubmissionsByTraveler(submission.traveler_id, submission.trip_group_id),
      selectStatusHistory(submissionId),
      selectFormFieldsByTrip(submission.trip_group_id),
      selectPaymentPlanBundleForSubmission(submissionId, agencyId),
      selectNotesBySubmission(submissionId),
    ])
    const formFields = formFieldsRows.map((f) => ({
      id: f.id,
      label: f.label,
      type: f.type,
      options: f.options ?? null,
    }))

    // Resolve author / actor display names in one round-trip. Caller
    // treats a missing id as null (renders "—"), so we omit entries for
    // ids the lookup didn't find instead of carrying nulls on the wire.
    const authorIds = new Set<string>()
    for (const n of notes) if (n.author_user_id) authorIds.add(n.author_user_id)
    for (const h of history) if (h.changed_by_user_id) authorIds.add(h.changed_by_user_id)
    const userNames = await selectUserNamesByIds(Array.from(authorIds))

    return NextResponse.json({
      submission,
      others,
      history,
      formFields,
      paymentPlan,
      notes,
      userNames,
    })
  } catch (err) {
    const { status, code } = classifyError(err)
    if (status >= 500) console.error("[api/submissions] failed", err instanceof Error ? err.message : String(err))
    return NextResponse.json({ error: code }, { status })
  }
}