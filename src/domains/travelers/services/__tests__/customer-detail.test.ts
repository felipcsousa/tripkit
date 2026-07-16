import { describe, it, expect, vi, beforeEach } from "vitest"

vi.mock("../../repositories/customer-directory", () => ({
  selectCustomerDetailById: vi.fn(),
  selectTravelerAggregatesByAgency: vi.fn(),
}))

vi.mock("@/domains/leads/repositories/submissions", () => ({
  selectSubmissionsForTraveler: vi.fn(),
}))

vi.mock("@/domains/payments/repositories/payment-installments", () => ({
  selectUnpaidInstallmentsForTraveler: vi.fn(),
}))

vi.mock("@/domains/payments/repositories/payment-plans", () => ({
  selectSubmissionIdsWithActivePlan: vi.fn(),
}))

vi.mock("server-only", () => ({}))

import { selectCustomerDetailById, selectTravelerAggregatesByAgency } from "../../repositories/customer-directory"
import { selectSubmissionsForTraveler, type SubmissionForDetailRow } from "@/domains/leads/repositories/submissions"
import { selectUnpaidInstallmentsForTraveler } from "@/domains/payments/repositories/payment-installments"
import { selectSubmissionIdsWithActivePlan } from "@/domains/payments/repositories/payment-plans"
import { loadCustomerFullDetail } from "../customer-detail"

const TRAVELER_ID = "11111111-1111-4111-8111-111111111111"
const AGENCY_ID = "agency-1"

const baseRow = {
  id: TRAVELER_ID,
  agency_id: AGENCY_ID,
  full_name: "Maria Silva",
  email: "maria@example.com",
  phone: "+55 11 99999-9999",
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-06-01T00:00:00.000Z",
}

const baseAgg = {
  traveler_id: TRAVELER_ID,
  submissions_count: 3,
  won_count: 1,
  paid_revenue_cents: 50000,
  last_activity_at: "2026-06-15T00:00:00.000Z",
}

const TODAY = new Date("2026-06-25T12:00:00.000Z")

beforeEach(() => {
  vi.clearAllMocks()
  // Default: no won submission has an active plan. Existing tests do
  // not care; the next-action-target tests override per-case.
  vi.mocked(selectSubmissionIdsWithActivePlan).mockResolvedValue(new Set())
})

describe("loadCustomerFullDetail", () => {
  it("returns null when loadCustomerDetail finds no traveler (cross-agency or missing)", async () => {
    vi.mocked(selectCustomerDetailById).mockResolvedValueOnce(null)
    vi.mocked(selectTravelerAggregatesByAgency).mockResolvedValueOnce({})
    vi.mocked(selectSubmissionsForTraveler).mockResolvedValueOnce([])
    vi.mocked(selectUnpaidInstallmentsForTraveler).mockResolvedValueOnce([])
    const out = await loadCustomerFullDetail(AGENCY_ID, TRAVELER_ID, TODAY)
    expect(out).toBeNull()
  })

  it("composes customer + submissions + installments + stats", async () => {
    vi.mocked(selectCustomerDetailById).mockResolvedValueOnce(baseRow)
    vi.mocked(selectTravelerAggregatesByAgency).mockResolvedValueOnce({ [TRAVELER_ID]: baseAgg })
    vi.mocked(selectSubmissionsForTraveler).mockResolvedValueOnce([])
    vi.mocked(selectUnpaidInstallmentsForTraveler).mockResolvedValueOnce([])

    const out = await loadCustomerFullDetail(AGENCY_ID, TRAVELER_ID, TODAY)
    expect(out).not.toBeNull()
    expect(out?.customer.id).toBe(TRAVELER_ID)
    expect(out?.customer.lifetimeRevenueCents).toBe(50000)
    expect(out?.submissions).toEqual([])
    expect(out?.installments).toEqual([])
    expect(out?.stats.submissionsCount).toBe(3)
    expect(out?.stats.wonCount).toBe(1)
    expect(out?.stats.lifetimeRevenueCents).toBe(50000)
    expect(out?.stats.activeInstallmentsCount).toBe(0)
    expect(out?.stats.overdueInstallmentsCount).toBe(0)
    expect(out?.stats.lastActivityAt).toBe("2026-06-15T00:00:00.000Z")
  })

  it("counts overdue installments from the view's effective_status='overdue' (not from due_date < today)", async () => {
    // Regression for C1: the DB view payment_installments_with_status
    // already rewrites overdue rows to effective_status='overdue'. The
    // previous predicate effective_status==='pending' && due_date < today
    // was dead in production — the view never produces that combo for a
    // past-due row. Trust the view: any row carrying effective_status
    // 'overdue' counts toward the KPI; due_date comparison is gone.
    vi.mocked(selectCustomerDetailById).mockResolvedValueOnce(baseRow)
    vi.mocked(selectTravelerAggregatesByAgency).mockResolvedValueOnce({ [TRAVELER_ID]: baseAgg })
    vi.mocked(selectSubmissionsForTraveler).mockResolvedValueOnce([])
    vi.mocked(selectUnpaidInstallmentsForTraveler).mockResolvedValueOnce([
      {
        id: "i1", payment_plan_id: "pp1", position: 1, amount_cents: 10000,
        paid_amount_cents: null, paid_at: null, paid_method: null,
        due_date: "2026-06-01", effective_status: "overdue", status: "pending",
        notes: null, receipt_url: null, payment_plans: null,
      },
      {
        id: "i2", payment_plan_id: "pp1", position: 2, amount_cents: 10000,
        paid_amount_cents: null, paid_at: null, paid_method: null,
        due_date: "2026-06-30", effective_status: "pending", status: "pending",
        notes: null, receipt_url: null, payment_plans: null,
      },
      {
        id: "i3", payment_plan_id: "pp1", position: 3, amount_cents: 10000,
        paid_amount_cents: 10000, paid_at: "2026-05-01T00:00:00Z", paid_method: "pix",
        due_date: "2026-04-01", effective_status: "paid", status: "paid",
        notes: null, receipt_url: null, payment_plans: null,
      },
    ])

    const out = await loadCustomerFullDetail(AGENCY_ID, TRAVELER_ID, TODAY)
    expect(out?.stats.activeInstallmentsCount).toBe(2)
    expect(out?.stats.overdueInstallmentsCount).toBe(1)
  })

  it("regression: counts a row with effective_status='overdue' even if due_date is in the future (view-derived)", async () => {
    // The view rewrites overdue based on its own clock + rules, which may
    // not perfectly align with `today` on the client. Trust the view.
    vi.mocked(selectCustomerDetailById).mockResolvedValueOnce(baseRow)
    vi.mocked(selectTravelerAggregatesByAgency).mockResolvedValueOnce({ [TRAVELER_ID]: baseAgg })
    vi.mocked(selectSubmissionsForTraveler).mockResolvedValueOnce([])
    vi.mocked(selectUnpaidInstallmentsForTraveler).mockResolvedValueOnce([
      {
        id: "i1", payment_plan_id: "pp1", position: 1, amount_cents: 10000,
        paid_amount_cents: null, paid_at: null, paid_method: null,
        due_date: "2027-01-01", effective_status: "overdue", status: "pending",
        notes: null, receipt_url: null, payment_plans: null,
      },
    ])

    const out = await loadCustomerFullDetail(AGENCY_ID, TRAVELER_ID, TODAY)
    expect(out?.stats.overdueInstallmentsCount).toBe(1)
    expect(out?.stats.overdueAmountCents).toBe(10000)
  })

  it("does NOT count a pending+past-due row unless the view rewrote it to overdue (regression: predicate was dead)", async () => {
    // The old code went `if (effective_status === 'pending' && due_date < today)`.
    // The view never returns that combo (it rewrites overdue rows first),
    // so this branch was dead in production. Now that we trust the view,
    // a row the view still classifies as 'pending' is NOT overdue — even
    // if due_date is in the past (e.g. the view's internal clock differs
    // from the page's today, or due_date < today is treated as 'pending
    // by admin choice').
    vi.mocked(selectCustomerDetailById).mockResolvedValueOnce(baseRow)
    vi.mocked(selectTravelerAggregatesByAgency).mockResolvedValueOnce({ [TRAVELER_ID]: baseAgg })
    vi.mocked(selectSubmissionsForTraveler).mockResolvedValueOnce([])
    vi.mocked(selectUnpaidInstallmentsForTraveler).mockResolvedValueOnce([
      {
        id: "i1", payment_plan_id: "pp1", position: 1, amount_cents: 10000,
        paid_amount_cents: null, paid_at: null, paid_method: null,
        due_date: "2026-06-01", effective_status: "pending", status: "pending",
        notes: null, receipt_url: null, payment_plans: null,
      },
    ])

    const out = await loadCustomerFullDetail(AGENCY_ID, TRAVELER_ID, TODAY)
    expect(out?.stats.overdueInstallmentsCount).toBe(0)
    expect(out?.stats.overdueAmountCents).toBe(0)
  })

  it("sums overdueAmountCents in cents from the overdue installments only (view-derived)", async () => {
    vi.mocked(selectCustomerDetailById).mockResolvedValueOnce(baseRow)
    vi.mocked(selectTravelerAggregatesByAgency).mockResolvedValueOnce({ [TRAVELER_ID]: baseAgg })
    vi.mocked(selectSubmissionsForTraveler).mockResolvedValueOnce([])
    vi.mocked(selectUnpaidInstallmentsForTraveler).mockResolvedValueOnce([
      {
        id: "i1", payment_plan_id: "pp1", position: 1, amount_cents: 12000,
        paid_amount_cents: null, paid_at: null, paid_method: null,
        due_date: "2026-05-01", effective_status: "overdue", status: "pending",
        notes: null, receipt_url: null, payment_plans: null,
      },
      {
        id: "i2", payment_plan_id: "pp1", position: 2, amount_cents: 30000,
        paid_amount_cents: null, paid_at: null, paid_method: null,
        due_date: "2026-06-30", effective_status: "pending", status: "pending",
        notes: null, receipt_url: null, payment_plans: null,
      },
      {
        id: "i3", payment_plan_id: "pp1", position: 3, amount_cents: 50000,
        paid_amount_cents: 50000, paid_at: "2026-05-01T00:00:00Z", paid_method: "pix",
        due_date: "2026-04-01", effective_status: "paid", status: "paid",
        notes: null, receipt_url: null, payment_plans: null,
      },
    ])

    const out = await loadCustomerFullDetail(AGENCY_ID, TRAVELER_ID, TODAY)
    // Only i1 carries effective_status='overdue'; i2 is pending, i3 is
    // paid. The view is the source of truth.
    expect(out?.stats.overdueAmountCents).toBe(12000)
  })

  it("computes unpaidAmountCents over the full set (pending + overdue), not just the sliced preview", async () => {
    // Regression for C2: the "A receber" KPI on CustomerPaymentsPanel was
    // reading `items.reduce((sum, i) => sum + i.amountCents, 0)` from
    // `model.upcomingInstallments` which is sliced to TOP_INSTALLMENTS=5.
    // Any installment past position 5 was invisible to the total. The
    // service must compute the total over every unpaid row so the panel
    // can read from stats and stop summing the preview.
    vi.mocked(selectCustomerDetailById).mockResolvedValueOnce(baseRow)
    vi.mocked(selectTravelerAggregatesByAgency).mockResolvedValueOnce({ [TRAVELER_ID]: baseAgg })
    vi.mocked(selectSubmissionsForTraveler).mockResolvedValueOnce([])
    vi.mocked(selectUnpaidInstallmentsForTraveler).mockResolvedValueOnce([
      mkInst({ id: "i1", amount: 10_000, status: "pending", due: "2026-06-30" }),
      mkInst({ id: "i2", amount: 20_000, status: "pending", due: "2026-07-15" }),
      mkInst({ id: "i3", amount: 30_000, status: "overdue", due: "2026-05-01" }),
      mkInst({ id: "i4", amount: 40_000, status: "pending", due: "2026-08-01" }),
      mkInst({ id: "i5", amount: 50_000, status: "pending", due: "2026-08-15" }),
      mkInst({ id: "i6", amount: 60_000, status: "pending", due: "2026-09-01" }),
      mkInst({ id: "i7", amount: 70_000, status: "pending", due: "2026-09-15" }),
      mkInst({ id: "i8", amount: 80_000, status: "pending", due: "2026-10-01" }),
      mkInst({ id: "i9", amount: 99_000, status: "paid", due: "2026-04-01" }),
    ])

    const out = await loadCustomerFullDetail(AGENCY_ID, TRAVELER_ID, TODAY)
    // 8 unpaid installments (7 pending + 1 overdue); paid excluded.
    // Total: 10k+20k+30k+40k+50k+60k+70k+80k = 360_000 cents.
    expect(out?.stats.unpaidAmountCents).toBe(360_000)
  })

  it("unpaidAmountCents excludes paid and canceled installments", async () => {
    vi.mocked(selectCustomerDetailById).mockResolvedValueOnce(baseRow)
    vi.mocked(selectTravelerAggregatesByAgency).mockResolvedValueOnce({ [TRAVELER_ID]: baseAgg })
    vi.mocked(selectSubmissionsForTraveler).mockResolvedValueOnce([])
    vi.mocked(selectUnpaidInstallmentsForTraveler).mockResolvedValueOnce([
      mkInst({ id: "i1", amount: 10_000, status: "pending", due: "2026-06-30" }),
      mkInst({ id: "i2", amount: 50_000, status: "paid", due: "2026-04-01" }),
      mkInst({ id: "i3", amount: 25_000, status: "canceled", due: "2026-03-01" }),
    ])

    const out = await loadCustomerFullDetail(AGENCY_ID, TRAVELER_ID, TODAY)
    expect(out?.stats.unpaidAmountCents).toBe(10_000)
  })

  it("unpaidAmountCents is 0 when no installments exist", async () => {
    vi.mocked(selectCustomerDetailById).mockResolvedValueOnce(baseRow)
    vi.mocked(selectTravelerAggregatesByAgency).mockResolvedValueOnce({ [TRAVELER_ID]: baseAgg })
    vi.mocked(selectSubmissionsForTraveler).mockResolvedValueOnce([])
    vi.mocked(selectUnpaidInstallmentsForTraveler).mockResolvedValueOnce([])

    const out = await loadCustomerFullDetail(AGENCY_ID, TRAVELER_ID, TODAY)
    expect(out?.stats.unpaidAmountCents).toBe(0)
  })

  it("reports lastActivityAt = null when there is no aggregate activity", async () => {
    vi.mocked(selectCustomerDetailById).mockResolvedValueOnce(baseRow)
    vi.mocked(selectTravelerAggregatesByAgency).mockResolvedValueOnce({})
    vi.mocked(selectSubmissionsForTraveler).mockResolvedValueOnce([])
    vi.mocked(selectUnpaidInstallmentsForTraveler).mockResolvedValueOnce([])

    const out = await loadCustomerFullDetail(AGENCY_ID, TRAVELER_ID, TODAY)
    expect(out?.stats.lastActivityAt).toBeNull()
    expect(out?.stats.submissionsCount).toBe(0)
    expect(out?.stats.wonCount).toBe(0)
    expect(out?.stats.lifetimeRevenueCents).toBe(0)
  })

  it("flags hasMoreSubmissions and trims to 50 when repo returns more than 50 rows", async () => {
    vi.mocked(selectCustomerDetailById).mockResolvedValueOnce(baseRow)
    vi.mocked(selectTravelerAggregatesByAgency).mockResolvedValueOnce({ [TRAVELER_ID]: baseAgg })
    // The picker needs status/trip_group_id/submitted_at — pad with
    // minimal valid values. This test only checks the slicing behavior.
    const manySubs = Array.from({ length: 51 }, (_, i) => ({
      id: `s${i}`,
      trip_group_id: `tg${i}`,
      status: "new" as const,
      submitted_at: `2026-06-${String(51 - i).padStart(2, "0")}T12:00:00.000Z`,
    })) as unknown as SubmissionForDetailRow[]
    vi.mocked(selectSubmissionsForTraveler).mockResolvedValueOnce(manySubs)
    vi.mocked(selectUnpaidInstallmentsForTraveler).mockResolvedValueOnce([])

    const out = await loadCustomerFullDetail(AGENCY_ID, TRAVELER_ID, TODAY)
    expect(out?.hasMoreSubmissions).toBe(true)
    expect(out?.submissions).toHaveLength(50)
    expect(out?.hasMoreInstallments).toBe(false)
  })

  it("uses default today when none is provided", async () => {
    vi.mocked(selectCustomerDetailById).mockResolvedValueOnce(baseRow)
    vi.mocked(selectTravelerAggregatesByAgency).mockResolvedValueOnce({ [TRAVELER_ID]: baseAgg })
    vi.mocked(selectSubmissionsForTraveler).mockResolvedValueOnce([])
    vi.mocked(selectUnpaidInstallmentsForTraveler).mockResolvedValueOnce([])

    const before = Date.now()
    const out = await loadCustomerFullDetail(AGENCY_ID, TRAVELER_ID)
    const after = Date.now()
    expect(out).not.toBeNull()
    // service used a fresh Date internally without throwing
    expect(before).toBeLessThanOrEqual(after)
  })
})

describe("loadCustomerFullDetail — next-action targets", () => {
  function mkSub(args: {
    id: string
    tripGroupId: string
    status: SubmissionForDetailRow["status"]
    submittedAt: string
    departureDate?: string
    returnDate?: string
  }): SubmissionForDetailRow {
    return {
      id: args.id,
      trip_group_id: args.tripGroupId,
      traveler_id: TRAVELER_ID,
      party_size: 1,
      notes: null,
      status: args.status,
      custom_field_values: {},
      submitted_at: args.submittedAt,
      created_at: args.submittedAt,
      updated_at: args.submittedAt,
      source: "manual",
      created_by_user_id: null,
      travelers: {
        id: TRAVELER_ID,
        full_name: "Maria Silva",
        email: "maria@example.com",
        phone: "+55 11 99999-9999",
      },
      trip_group: {
        id: args.tripGroupId,
        name: "Trip",
        slug: args.tripGroupId,
        agency_id: AGENCY_ID,
        departure_date: args.departureDate ?? "2026-12-01",
        return_date: args.returnDate ?? "2026-12-10",
        status: "open",
        destination: "Beach",
        total_spots: 10,
        price_per_person_cents: 100000,
      },
    }
  }

  it("returns both targets null when there are no submissions", async () => {
    vi.mocked(selectCustomerDetailById).mockResolvedValueOnce(baseRow)
    vi.mocked(selectTravelerAggregatesByAgency).mockResolvedValueOnce({ [TRAVELER_ID]: baseAgg })
    vi.mocked(selectSubmissionsForTraveler).mockResolvedValueOnce([])
    vi.mocked(selectUnpaidInstallmentsForTraveler).mockResolvedValueOnce([])

    const out = await loadCustomerFullDetail(AGENCY_ID, TRAVELER_ID, TODAY)
    expect(out?.wonWithoutPlan).toBeNull()
    expect(out?.followUp).toBeNull()
    // Empty won list still passes through the repo (fast-path empty Set),
    // but it must carry the agency's id so the repo can scope the lookup.
    expect(selectSubmissionIdsWithActivePlan).toHaveBeenCalledWith([], AGENCY_ID)
  })

  it("picks newest won without active plan and the newest non-terminal follow-up", async () => {
    vi.mocked(selectCustomerDetailById).mockResolvedValueOnce(baseRow)
    vi.mocked(selectTravelerAggregatesByAgency).mockResolvedValueOnce({ [TRAVELER_ID]: baseAgg })
    vi.mocked(selectSubmissionsForTraveler).mockResolvedValueOnce([
      mkSub({ id: "old-won", tripGroupId: "trip-old", status: "won", submittedAt: "2026-05-01T12:00:00.000Z" }),
      mkSub({ id: "newest-won", tripGroupId: "trip-new", status: "won", submittedAt: "2026-06-10T12:00:00.000Z" }),
      mkSub({ id: "contacted", tripGroupId: "trip-c", status: "contacted", submittedAt: "2026-06-15T12:00:00.000Z" }),
      mkSub({ id: "lost", tripGroupId: "trip-l", status: "lost", submittedAt: "2026-06-20T12:00:00.000Z" }),
    ])
    vi.mocked(selectUnpaidInstallmentsForTraveler).mockResolvedValueOnce([])
    // Only the older won has an active plan.
    vi.mocked(selectSubmissionIdsWithActivePlan).mockResolvedValueOnce(new Set(["old-won"]))

    const out = await loadCustomerFullDetail(AGENCY_ID, TRAVELER_ID, TODAY)
    expect(out?.wonWithoutPlan).toEqual({ submissionId: "newest-won", tripGroupId: "trip-new" })
    expect(out?.followUp).toEqual({ submissionId: "contacted", tripGroupId: "trip-c" })
    // Only the won ids cross the repo boundary — never the full submission set.
    expect(selectSubmissionIdsWithActivePlan).toHaveBeenCalledWith(
      ["old-won", "newest-won"],
      AGENCY_ID,
    )
  })

  it("promotes customer.status to 'em-viagem' when a won trip covers today (P2 critique)", async () => {
    // The 360 fiche previously always showed activeTrip: null, so
    // deriveCustomerStatus could never emit 'em-viagem'. The picker
    // now feeds the won trip window into toCustomerView via the
    // service, surfacing the locked status badge label.
    vi.mocked(selectCustomerDetailById).mockResolvedValueOnce(baseRow)
    vi.mocked(selectTravelerAggregatesByAgency).mockResolvedValueOnce({ [TRAVELER_ID]: baseAgg })
    vi.mocked(selectSubmissionsForTraveler).mockResolvedValueOnce([
      mkSub({
        id: "won-trip",
        tripGroupId: "trip-current",
        status: "won",
        submittedAt: "2026-04-10T12:00:00.000Z",
        departureDate: "2026-06-20",
        returnDate: "2026-06-30",
      }),
    ])
    vi.mocked(selectUnpaidInstallmentsForTraveler).mockResolvedValueOnce([])
    vi.mocked(selectSubmissionIdsWithActivePlan).mockResolvedValueOnce(new Set())

    const out = await loadCustomerFullDetail(AGENCY_ID, TRAVELER_ID, TODAY)
    // TODAY = 2026-06-25, trip window covers 2026-06-20 → 2026-06-30.
    // active trip + wonCount = 1 → recurring baseline is overridden
    // by em-viagem (vip threshold not met).
    expect(out?.customer.status).toBe("em-viagem")
  })

  it("keeps status='recorrente' when the won trip ended before today", async () => {
    // Defensive: a won submission whose window is already in the past
    // must not promote the customer to em-viagem, even though the
    // submission is still 'won'.
    vi.mocked(selectCustomerDetailById).mockResolvedValueOnce(baseRow)
    vi.mocked(selectTravelerAggregatesByAgency).mockResolvedValueOnce({ [TRAVELER_ID]: baseAgg })
    vi.mocked(selectSubmissionsForTraveler).mockResolvedValueOnce([
      mkSub({
        id: "old-won-trip",
        tripGroupId: "trip-past",
        status: "won",
        submittedAt: "2026-01-15T12:00:00.000Z",
        departureDate: "2026-04-01",
        returnDate: "2026-04-10",
      }),
    ])
    vi.mocked(selectUnpaidInstallmentsForTraveler).mockResolvedValueOnce([])
    vi.mocked(selectSubmissionIdsWithActivePlan).mockResolvedValueOnce(new Set())

    const out = await loadCustomerFullDetail(AGENCY_ID, TRAVELER_ID, TODAY)
    expect(out?.customer.status).toBe("recorrente")
  })

  it("keeps status='recorrente' when only non-terminal submissions cover today", async () => {
    // The picker restricts to status='won'; a 'contacted' or
    // 'negotiating' submission covering today does not promote the
    // customer. The sale isn't booked yet.
    vi.mocked(selectCustomerDetailById).mockResolvedValueOnce(baseRow)
    vi.mocked(selectTravelerAggregatesByAgency).mockResolvedValueOnce({ [TRAVELER_ID]: baseAgg })
    vi.mocked(selectSubmissionsForTraveler).mockResolvedValueOnce([
      mkSub({
        id: "negotiating-active",
        tripGroupId: "trip-current",
        status: "negotiating",
        submittedAt: "2026-04-10T12:00:00.000Z",
        departureDate: "2026-06-20",
        returnDate: "2026-06-30",
      }),
    ])
    vi.mocked(selectUnpaidInstallmentsForTraveler).mockResolvedValueOnce([])
    vi.mocked(selectSubmissionIdsWithActivePlan).mockResolvedValueOnce(new Set())

    const out = await loadCustomerFullDetail(AGENCY_ID, TRAVELER_ID, TODAY)
    expect(out?.customer.status).toBe("recorrente")
  })

  it("falls back to the older won when the newest already has an active plan", async () => {
    vi.mocked(selectCustomerDetailById).mockResolvedValueOnce(baseRow)
    vi.mocked(selectTravelerAggregatesByAgency).mockResolvedValueOnce({ [TRAVELER_ID]: baseAgg })
    vi.mocked(selectSubmissionsForTraveler).mockResolvedValueOnce([
      mkSub({ id: "old-won", tripGroupId: "trip-old", status: "won", submittedAt: "2026-05-01T12:00:00.000Z" }),
      mkSub({ id: "newest-won", tripGroupId: "trip-new", status: "won", submittedAt: "2026-06-10T12:00:00.000Z" }),
    ])
    vi.mocked(selectUnpaidInstallmentsForTraveler).mockResolvedValueOnce([])
    vi.mocked(selectSubmissionIdsWithActivePlan).mockResolvedValueOnce(new Set(["newest-won"]))

    const out = await loadCustomerFullDetail(AGENCY_ID, TRAVELER_ID, TODAY)
    expect(out?.wonWithoutPlan).toEqual({ submissionId: "old-won", tripGroupId: "trip-old" })
  })

  it("returns wonWithoutPlan null when every won submission already has a plan", async () => {
    vi.mocked(selectCustomerDetailById).mockResolvedValueOnce(baseRow)
    vi.mocked(selectTravelerAggregatesByAgency).mockResolvedValueOnce({ [TRAVELER_ID]: baseAgg })
    vi.mocked(selectSubmissionsForTraveler).mockResolvedValueOnce([
      mkSub({ id: "won-1", tripGroupId: "trip-1", status: "won", submittedAt: "2026-05-01T12:00:00.000Z" }),
      mkSub({ id: "won-2", tripGroupId: "trip-2", status: "won", submittedAt: "2026-06-01T12:00:00.000Z" }),
    ])
    vi.mocked(selectUnpaidInstallmentsForTraveler).mockResolvedValueOnce([])
    vi.mocked(selectSubmissionIdsWithActivePlan).mockResolvedValueOnce(new Set(["won-1", "won-2"]))

    const out = await loadCustomerFullDetail(AGENCY_ID, TRAVELER_ID, TODAY)
    expect(out?.wonWithoutPlan).toBeNull()
    // followUp: no non-terminal rows, falls back to latest any status -> won-2.
    expect(out?.followUp).toEqual({ submissionId: "won-2", tripGroupId: "trip-2" })
  })

  it("falls back to the latest any-status submission when no non-terminal row exists", async () => {
    vi.mocked(selectCustomerDetailById).mockResolvedValueOnce(baseRow)
    vi.mocked(selectTravelerAggregatesByAgency).mockResolvedValueOnce({ [TRAVELER_ID]: baseAgg })
    vi.mocked(selectSubmissionsForTraveler).mockResolvedValueOnce([
      mkSub({ id: "won-1", tripGroupId: "trip-1", status: "won", submittedAt: "2026-05-01T12:00:00.000Z" }),
      mkSub({ id: "won-2", tripGroupId: "trip-2", status: "won", submittedAt: "2026-06-01T12:00:00.000Z" }),
      mkSub({ id: "lost", tripGroupId: "trip-l", status: "lost", submittedAt: "2026-06-20T12:00:00.000Z" }),
    ])
    vi.mocked(selectUnpaidInstallmentsForTraveler).mockResolvedValueOnce([])
    vi.mocked(selectSubmissionIdsWithActivePlan).mockResolvedValueOnce(new Set(["won-1", "won-2"]))

    const out = await loadCustomerFullDetail(AGENCY_ID, TRAVELER_ID, TODAY)
    expect(out?.followUp).toEqual({ submissionId: "lost", tripGroupId: "trip-l" })
    expect(out?.wonWithoutPlan).toBeNull()
  })

  it("returns wonWithoutPlan null and a contacted follow-up when only non-terminal rows exist", async () => {
    vi.mocked(selectCustomerDetailById).mockResolvedValueOnce(baseRow)
    vi.mocked(selectTravelerAggregatesByAgency).mockResolvedValueOnce({ [TRAVELER_ID]: baseAgg })
    vi.mocked(selectSubmissionsForTraveler).mockResolvedValueOnce([
      mkSub({ id: "new", tripGroupId: "trip-n", status: "new", submittedAt: "2026-06-01T12:00:00.000Z" }),
      mkSub({ id: "contacted", tripGroupId: "trip-c", status: "contacted", submittedAt: "2026-06-15T12:00:00.000Z" }),
      mkSub({ id: "negotiating", tripGroupId: "trip-ne", status: "negotiating", submittedAt: "2026-06-10T12:00:00.000Z" }),
    ])
    vi.mocked(selectUnpaidInstallmentsForTraveler).mockResolvedValueOnce([])
    vi.mocked(selectSubmissionIdsWithActivePlan).mockResolvedValueOnce(new Set())

    const out = await loadCustomerFullDetail(AGENCY_ID, TRAVELER_ID, TODAY)
    expect(out?.wonWithoutPlan).toBeNull()
    expect(out?.followUp).toEqual({ submissionId: "contacted", tripGroupId: "trip-c" })
    // No won rows at all — still hits the repo with [] so the fast-path
    // empty Set runs without a query.
    expect(selectSubmissionIdsWithActivePlan).toHaveBeenCalledWith([], AGENCY_ID)
  })

  it("picks targets from RAW submissions before the FETCH_LIMIT slice (newest target not lost)", async () => {
    // Regression: the picker must see submissions beyond the 50-row
    // display slice. If we sliced first, the only won-without-plan row
    // (51st, oldest) would never reach pickNewestWonWithoutActivePlan.
    vi.mocked(selectCustomerDetailById).mockResolvedValueOnce(baseRow)
    vi.mocked(selectTravelerAggregatesByAgency).mockResolvedValueOnce({ [TRAVELER_ID]: baseAgg })

    const newestContacted: SubmissionForDetailRow[] = Array.from(
      { length: 50 },
      (_, i) =>
        mkSub({
          id: `contacted-${i}`,
          tripGroupId: `trip-c-${i}`,
          status: "contacted",
          submittedAt: new Date(2026, 5, 15 - i).toISOString(),
        }),
    )
    // 51st row (oldest by submitted_at): the only won without a plan.
    const oldestWon = mkSub({
      id: "oldest-won",
      tripGroupId: "trip-oldest",
      status: "won",
      submittedAt: "2025-01-01T12:00:00.000Z",
    })
    const manySubs = [...newestContacted, oldestWon]
    vi.mocked(selectSubmissionsForTraveler).mockResolvedValueOnce(manySubs)
    vi.mocked(selectUnpaidInstallmentsForTraveler).mockResolvedValueOnce([])
    vi.mocked(selectSubmissionIdsWithActivePlan).mockResolvedValueOnce(new Set())

    const out = await loadCustomerFullDetail(AGENCY_ID, TRAVELER_ID, TODAY)
    expect(out?.hasMoreSubmissions).toBe(true)
    expect(out?.submissions).toHaveLength(50)
    // Despite being outside the display slice, the picker found it.
    expect(out?.wonWithoutPlan).toEqual({
      submissionId: "oldest-won",
      tripGroupId: "trip-oldest",
    })
    // followUp is the newest non-terminal in the raw set (newestContacted[0]).
    expect(out?.followUp).toEqual({
      submissionId: "contacted-0",
      tripGroupId: "trip-c-0",
    })
  })
})

function mkInst(args: {
  id: string
  amount: number
  status: "pending" | "paid" | "overdue" | "canceled"
  due: string
}) {
  return {
    id: args.id,
    payment_plan_id: "pp1",
    position: 1,
    amount_cents: args.amount,
    paid_amount_cents: args.status === "paid" ? args.amount : null,
    paid_at: null,
    paid_method: null,
    due_date: args.due,
    effective_status: args.status,
    status: "pending" as const,
    notes: null,
    receipt_url: null,
    payment_plans: null,
  }
}