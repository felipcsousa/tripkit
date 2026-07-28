import { describe, it, expect } from "vitest"
import { toCustomerDetailViewModel } from "../customer-detail-adapters"
import type { CustomerDetail360 } from "@/domains/travelers/server"

const TRAVELER_ID = "11111111-1111-4111-8111-111111111111"
const AGENCY_ID = "agency-1"

const baseDetail: CustomerDetail360 = {
  customer: {
    id: TRAVELER_ID,
    fullName: "Maria Silva",
    email: "maria@example.com",
    phone: "+55 11 99999-9999",
    agencyId: AGENCY_ID,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-06-01T00:00:00.000Z",
    submissionsCount: 3,
    wonCount: 1,
    lifetimeRevenueCents: 150000,
    lastActivityAt: "2026-06-15T00:00:00.000Z",
    status: "recorrente",
  },
  submissions: [],
  installments: [],
  hasMoreSubmissions: false,
  hasMoreInstallments: false,
  // Next-action targets: the adapter doesn't read these, but the type
  // extension requires the fields. Adapter tests stay isolated from the
  // next-action feature.
  wonWithoutPlan: null,
  followUp: null,
  stats: {
    submissionsCount: 3,
    wonCount: 1,
    lifetimeRevenueCents: 150000,
    activeInstallmentsCount: 0,
    overdueInstallmentsCount: 0,
    overdueAmountCents: 0,
    unpaidAmountCents: 0,
    lastActivityAt: "2026-06-15T00:00:00.000Z",
  },
}

describe("toCustomerDetailViewModel", () => {
  it("returns a view model with customer, stats, and empty lists when input has no rows", () => {
    const vm = toCustomerDetailViewModel({ detail: baseDetail })
    expect(vm.customer.fullName).toBe("Maria Silva")
    expect(vm.stats.submissionsCount).toBe(3)
    expect(vm.recentSubmissions).toEqual([])
    expect(vm.upcomingInstallments).toEqual([])
    expect(vm.trips).toEqual([])
  })

  it("derives model.trips from submissions without requiring a tripGroups arg", () => {
    // Regression for the page never passing `tripGroups`: the trips panel
    // must be assembled from the (tripGroupId, tripName, tripSlug) tuples
    // already present on each submission. No extra query needed.
    const submissions = [
      makeSubmission({ id: "00000000-0000-4000-8000-000000000001", tripGroupId: "00000000-0000-4000-8000-000000000aaa", tripName: "Noronha", tripSlug: "noronha-2026", submittedAt: "2026-06-01T00:00:00.000Z" }),
      makeSubmission({ id: "00000000-0000-4000-8000-000000000002", tripGroupId: "00000000-0000-4000-8000-000000000aaa", tripName: "Noronha", tripSlug: "noronha-2026", submittedAt: "2026-06-02T00:00:00.000Z" }),
      makeSubmission({ id: "00000000-0000-4000-8000-000000000003", tripGroupId: "00000000-0000-4000-8000-000000000bbb", tripName: "Gramado", tripSlug: "gramado-2026", submittedAt: "2026-06-03T00:00:00.000Z" }),
    ]
    const vm = toCustomerDetailViewModel({
      detail: { ...baseDetail, submissions },
    })
    expect(vm.trips).toHaveLength(2)
    const ids = vm.trips.map((t) => t.id).sort()
    expect(ids).toEqual([
      "00000000-0000-4000-8000-000000000aaa",
      "00000000-0000-4000-8000-000000000bbb",
    ])
    const noronha = vm.trips.find((t) => t.id === "00000000-0000-4000-8000-000000000aaa")!
    expect(noronha.name).toBe("Noronha")
    expect(noronha.href).toBe("/trips/00000000-0000-4000-8000-000000000aaa")
  })
  it("sets model.trips[*].leadStatus to the newest submission's status per trip_group (lead-status provenance)", () => {
    // Spec: the trips panel surfaces the customer's relationship
    // (latest submission's status) per trip. The adapter must walk
    // the full submissions list — NOT just the trimmed `recentSubmissions`
    // top 5 — and pick the highest `submitted_at` per tripGroupId, so
    // trips whose newest submission is older than the cutoff still get
    // a correct badge.
    const submissions = [
      makeSubmission({
        id: "00000000-0000-4000-8000-000000000001",
        tripGroupId: "00000000-0000-4000-8000-000000000aaa",
        tripName: "Noronha",
        submittedAt: "2026-06-01T00:00:00.000Z",
        status: "new",
      }),
      makeSubmission({
        id: "00000000-0000-4000-8000-000000000002",
        tripGroupId: "00000000-0000-4000-8000-000000000aaa",
        tripName: "Noronha",
        // Newest for Noronha — must drive the badge.
        submittedAt: "2026-07-15T00:00:00.000Z",
        status: "negotiating",
      }),
      makeSubmission({
        id: "00000000-0000-4000-8000-000000000003",
        tripGroupId: "00000000-0000-4000-8000-000000000bbb",
        tripName: "Gramado",
        submittedAt: "2026-06-03T00:00:00.000Z",
        status: "won",
      }),
    ]
    const vm = toCustomerDetailViewModel({
      detail: { ...baseDetail, submissions },
    })
    const noronha = vm.trips.find((t) => t.id === "00000000-0000-4000-8000-000000000aaa")!
    const gramado = vm.trips.find((t) => t.id === "00000000-0000-4000-8000-000000000bbb")!
    expect(noronha.leadStatus).toBe("negotiating")
    expect(gramado.leadStatus).toBe("won")
  })

  it("sets leadStatus from the sole submission when a trip has exactly one", () => {
    // Trips are derived from submissions, so a trip with zero matching
    // submissions cannot appear in `vm.trips`. The null leadStatus path is
    // covered by the unrecognized-status parse test below.
    const submissions = [
      makeSubmission({
        id: "00000000-0000-4000-8000-000000000001",
        tripGroupId: "00000000-0000-4000-8000-000000000aaa",
        submittedAt: "2026-06-01T00:00:00.000Z",
      }),
    ]
    const vm = toCustomerDetailViewModel({
      detail: { ...baseDetail, submissions },
    })
    expect(vm.trips).toHaveLength(1)
    expect(vm.trips[0]!.leadStatus).toBe("new")
  })

  it("normalizes an unrecognized status on the newest submission to leadStatus=null (defensive parse)", () => {
    // A future migration that adds a stage outside the locked 5-key
    // enum must NOT leak into the badge. Same posture as `status`.
    const submissions = [
      makeSubmission({
        id: "00000000-0000-4000-8000-000000000001",
        tripGroupId: "00000000-0000-4000-8000-000000000aaa",
        submittedAt: "2026-06-01T00:00:00.000Z",
        // Force an out-of-enum value through the repository type via
        // a cast — the adapter must defensively reject it.
        status: "future_state_not_in_enum" as unknown as "new",
      }),
    ]
    const vm = toCustomerDetailViewModel({
      detail: { ...baseDetail, submissions },
    })
    expect(vm.trips).toHaveLength(1)
    expect(vm.trips[0]!.leadStatus).toBeNull()
  })
  it("reads departureDate/returnDate from submission.trip_group, not hardcoded empty strings", () => {
    // Regression for B2: the adapter used to hardcode `departureDate: ""`,
    // `returnDate: ""`, which made `TripSummary → formatDateRange("","")`
    // render an em-dash placeholder on the Viagens panel (and used to
    // render "Invalid Date → Invalid Date" before the helper grew its
    // em-dash fallback). The select already returns the joined
    // trip_group; the adapter just has to forward its date columns
    // instead of inventing empty strings.
    const submissions = [
      makeSubmission({
        id: "00000000-0000-4000-8000-000000000001",
        tripGroupId: "00000000-0000-4000-8000-000000000aaa",
        status: "won",
        tripGroup: { departure_date: "2026-10-18", return_date: "2026-10-21" },
      }),
    ]
    const vm = toCustomerDetailViewModel({
      detail: { ...baseDetail, submissions },
    })
    expect(vm.trips).toHaveLength(1)
    const [noronha] = vm.trips
    expect(noronha?.departureDate).toBe("2026-10-18")
    expect(noronha?.returnDate).toBe("2026-10-21")
  })

  it("falls back to empty string dates when trip_group joined columns are missing (defensive)", () => {
    // The select may legitimately omit departure_date/return_date for
    // older rows or in degraded schemas. The adapter must not crash and
    // must keep producing a TripSummaryView; the format helpers treat
    // empty strings as "no range" via the existing em-dash fallback.
    const submissions = [
      makeSubmission({
        id: "00000000-0000-4000-8000-000000000001",
        tripGroupId: "00000000-0000-4000-8000-000000000aaa",
      }),
    ]
    const vm = toCustomerDetailViewModel({
      detail: { ...baseDetail, submissions },
    })
    expect(vm.trips).toHaveLength(1)
    expect(vm.trips[0]?.departureDate).toBe("")
    expect(vm.trips[0]?.returnDate).toBe("")
  })

  it("forwards trip_group.status / destination / total_spots / price_per_person_cents from the joined row (no hardcoded 'draft' or zeros)", async () => {
    // Regression for C3: the adapter used to hardcode
    //   status: "draft", destination: "", totalSpots: 0, ...
    // for every trip, which made the Viagens panel render "Rascunho",
    // blank destination, "0 vagas", and "—" for every customer. The repo
    // select now projects those columns and the adapter must read them.
    const submissions = [
      makeSubmission({
        id: "00000000-0000-4000-8000-000000000001",
        tripGroupId: "00000000-0000-4000-8000-000000000aaa",
        status: "won",
        tripGroup: {
          agency_id: AGENCY_ID,
          departure_date: "2026-10-18",
          return_date: "2026-10-21",
          status: "capturing",
          destination: "Fernando de Noronha, PE",
          total_spots: 20,
          price_per_person_cents: 450000,
        },
      }),
    ]
    const vm = toCustomerDetailViewModel({
      detail: { ...baseDetail, submissions },
    })
    expect(vm.trips).toHaveLength(1)
    const [trip] = vm.trips
    expect(trip?.status).toBe("capturing")
    expect(trip?.destination).toBe("Fernando de Noronha, PE")
    expect(trip?.totalSpots).toBe(20)
    expect(trip?.pricePerPersonCents).toBe(450000)
  })

  it("returns status=null (not 'draft') when trip_group.status is missing or unrecognized", async () => {
    // Spec C3: do not lie with a hardcoded "draft" badge. If the joined
    // row omits status (e.g. older schema, missing column), the adapter
    // surfaces null and the panel renders the "—" badge.
    const submissions = [
      makeSubmission({
        id: "00000000-0000-4000-8000-000000000001",
        tripGroupId: "00000000-0000-4000-8000-000000000aaa",
        status: "won",
        tripGroup: {
          agency_id: AGENCY_ID,
          departure_date: "2026-10-18",
          return_date: "2026-10-21",
          // status intentionally omitted
        },
      }),
    ]
    const vm = toCustomerDetailViewModel({
      detail: { ...baseDetail, submissions },
    })
    expect(vm.trips[0]?.status).toBeNull()
  })

  it("returns status=null when trip_group.status is an unrecognized string (defensive parse)", async () => {
    // If the DB ever holds a status outside the TripGroupStatus enum
    // (added in a newer migration), the adapter must not silently coerce
    // it to a wrong literal — it must surface null and let the panel
    // render "—" until the schema + enum are reconciled.
    const submissions = [
      makeSubmission({
        id: "00000000-0000-4000-8000-000000000001",
        tripGroupId: "00000000-0000-4000-8000-000000000aaa",
        status: "won",
        tripGroup: {
          agency_id: AGENCY_ID,
          departure_date: "2026-10-18",
          return_date: "2026-10-21",
          status: "future_state_not_in_enum",
        },
      }),
    ]
    const vm = toCustomerDetailViewModel({
      detail: { ...baseDetail, submissions },
    })
    expect(vm.trips[0]?.status).toBeNull()
  })

  it("falls back to destination='' and totalSpots=0 when trip_group omits those columns (defensive)", async () => {
    // The Supabase types for trip_groups include destination/total_spots,
    // but the adapter must tolerate older schemas where the columns are
    // missing without crashing. Leave them as empty / 0 — never invent
    // a real-looking value.
    const submissions = [
      makeSubmission({
        id: "00000000-0000-4000-8000-000000000001",
        tripGroupId: "00000000-0000-4000-8000-000000000aaa",
        status: "won",
        tripGroup: {
          agency_id: AGENCY_ID,
          departure_date: "2026-10-18",
          return_date: "2026-10-21",
          // destination / total_spots omitted
        },
      }),
    ]
    const vm = toCustomerDetailViewModel({
      detail: { ...baseDetail, submissions },
    })
    expect(vm.trips[0]?.destination).toBe("")
    expect(vm.trips[0]?.totalSpots).toBe(0)
  })

  it("does not accept a tripGroups argument (caller does not need to pass it)", () => {
    // Type-level test: the adapter signature was simplified to drop the
    // tripGroups arg, which was always empty in production. Verified at
    // compile time; the runtime check below confirms calling with no arg
    // does not throw.
    expect(() =>
      toCustomerDetailViewModel({
        detail: { ...baseDetail, submissions: [] },
      })
    ).not.toThrow()
  })

  it("trims submissions to top 5 by submitted_at DESC (schema boundary parse)", () => {
    const submissions = Array.from({ length: 8 }, (_, i) =>
      makeSubmission({
        id: `00000000-0000-4000-8000-00000000000${i}`,
        tripGroupId: "00000000-0000-4000-8000-000000000099",
        submittedAt: new Date(2026, 5, i + 1).toISOString(),
      })
    )

    const vm = toCustomerDetailViewModel({
      detail: { ...baseDetail, submissions },
    })
    expect(vm.recentSubmissions).toHaveLength(5)
    // Most recent first (index 7 → index 3)
    expect(vm.recentSubmissions[0]?.id).toBe("00000000-0000-4000-8000-000000000007")
    expect(vm.recentSubmissions[4]?.id).toBe("00000000-0000-4000-8000-000000000003")
  })

  it("trims installments to top 5 unpaid by due_date ASC", () => {
    // The repository now filters paid/canceled before the rows reach the
    // adapter (perf fix: `.in("effective_status", ["pending","overdue"])`).
    // Adapter contract: only unpaid rows are fed in. Trim to top 5.
    const installments = [
      makeInstallment({ id: "00000000-0000-4000-8000-000000000002", dueDate: "2026-06-10", effectiveStatus: "pending" }),
      makeInstallment({ id: "00000000-0000-4000-8000-000000000003", dueDate: "2026-07-15", effectiveStatus: "pending" }),
      makeInstallment({ id: "00000000-0000-4000-8000-000000000004", dueDate: "2026-07-20", effectiveStatus: "pending" }),
      makeInstallment({ id: "00000000-0000-4000-8000-000000000005", dueDate: "2026-08-01", effectiveStatus: "pending" }),
      makeInstallment({ id: "00000000-0000-4000-8000-000000000006", dueDate: "2026-08-15", effectiveStatus: "pending" }),
      makeInstallment({ id: "00000000-0000-4000-8000-000000000007", dueDate: "2026-09-01", effectiveStatus: "pending" }),
      makeInstallment({ id: "00000000-0000-4000-8000-000000000008", dueDate: "2026-09-15", effectiveStatus: "overdue" }),
    ]
    const vm = toCustomerDetailViewModel({
      detail: { ...baseDetail, installments },
    })
    expect(vm.upcomingInstallments).toHaveLength(5)
    expect(vm.upcomingInstallments[0]?.id).toBe("00000000-0000-4000-8000-000000000002")
    expect(vm.upcomingInstallments[4]?.id).toBe("00000000-0000-4000-8000-000000000006")
    // 6th and 7th unpaid are trimmed.
    expect(vm.upcomingInstallments.find((i) => i.id === "00000000-0000-4000-8000-000000000007")).toBeUndefined()
    expect(vm.upcomingInstallments.find((i) => i.id === "00000000-0000-4000-8000-000000000008")).toBeUndefined()
  })

  it("skips submissions that fail schema parse (does not crash)", () => {
    const submissions = [
      makeSubmission({ id: "00000000-0000-4000-8000-000000000001" }),
      makeSubmission({ id: "not-a-uuid" }),
    ]

    const vm = toCustomerDetailViewModel({
      detail: { ...baseDetail, submissions },
    })
    expect(vm.recentSubmissions).toHaveLength(1)
    expect(vm.recentSubmissions[0]?.id).toBe("00000000-0000-4000-8000-000000000001")
  })

  it("skips installments that fail schema parse", () => {
    const installments = [
      makeInstallment({ id: "00000000-0000-4000-8000-000000000010", dueDate: "2026-06-10" }),
      makeInstallment({ id: "00000000-0000-4000-8000-000000000011", amountCents: -1 }),
    ]
    const vm = toCustomerDetailViewModel({
      detail: { ...baseDetail, installments },
    })
    expect(vm.upcomingInstallments).toHaveLength(1)
    expect(vm.upcomingInstallments[0]?.id).toBe("00000000-0000-4000-8000-000000000010")
  })
})

describe("toCustomerDetailViewModel — next-action target pass-through", () => {
  const NOW = new Date("2026-07-16T12:00:00.000Z")

  it("forwards wonWithoutPlan and followUp targets onto the view model", () => {
    const wonWithoutPlan = {
      submissionId: "00000000-0000-4000-8000-000000000aaa",
      tripGroupId: "00000000-0000-4000-8000-000000000bbb",
    }
    const followUp = {
      submissionId: "00000000-0000-4000-8000-000000000ccc",
      tripGroupId: "00000000-0000-4000-8000-000000000ddd",
    }

    const vm = toCustomerDetailViewModel({
      detail: { ...baseDetail, wonWithoutPlan, followUp },
      now: NOW,
    })

    expect(vm.wonWithoutPlan).toEqual(wonWithoutPlan)
    expect(vm.followUp).toEqual(followUp)
  })

  it("derives nextAction.kind='collect' from stats when overdue installments exist", () => {
    const vm = toCustomerDetailViewModel({
      detail: {
        ...baseDetail,
        stats: {
          ...baseDetail.stats,
          overdueInstallmentsCount: 2,
          overdueAmountCents: 123456,
        },
        wonWithoutPlan: {
          submissionId: "00000000-0000-4000-8000-000000000aaa",
          tripGroupId: "00000000-0000-4000-8000-000000000bbb",
        },
        followUp: {
          submissionId: "00000000-0000-4000-8000-000000000ccc",
          tripGroupId: "00000000-0000-4000-8000-000000000ddd",
        },
      },
      now: NOW,
    })

    expect(vm.nextAction?.kind).toBe("collect")
    expect(vm.nextAction?.href).toBe(`/receivables?traveler=${TRAVELER_ID}`)
    expect(vm.nextAction?.callout).toBe(true)
    expect(vm.nextAction?.label).toBe("Cobrar R$ 1.234,56")
  })

  it("collect overrides create_plan and follow_up signals (priority order)", () => {
    // Both overdue and won-without-plan and follow-up targets are present.
    // The locked priority is collect > create_plan > follow_up. The
    // adapter must surface the overdue action, not the soft signals.
    const vm = toCustomerDetailViewModel({
      detail: {
        ...baseDetail,
        stats: {
          ...baseDetail.stats,
          overdueInstallmentsCount: 1,
          overdueAmountCents: 5000,
        },
        wonWithoutPlan: {
          submissionId: "00000000-0000-4000-8000-000000000aaa",
          tripGroupId: "00000000-0000-4000-8000-000000000bbb",
        },
        followUp: {
          submissionId: "00000000-0000-4000-8000-000000000ccc",
          tripGroupId: "00000000-0000-4000-8000-000000000ddd",
        },
      },
      now: NOW,
    })

    expect(vm.nextAction?.kind).toBe("collect")
  })

  it("derives nextAction.kind='create_plan' when no overdue and a wonWithoutPlan target exists", () => {
    const wonWithoutPlan = {
      submissionId: "00000000-0000-4000-8000-000000000aaa",
      tripGroupId: "00000000-0000-4000-8000-000000000bbb",
    }

    const vm = toCustomerDetailViewModel({
      detail: { ...baseDetail, wonWithoutPlan, followUp: null },
      now: NOW,
    })

    expect(vm.nextAction?.kind).toBe("create_plan")
    expect(vm.nextAction?.href).toBe(
      `/trips/${wonWithoutPlan.tripGroupId}/submissions?submission=${wonWithoutPlan.submissionId}`
    )
    expect(vm.nextAction?.callout).toBe(false)
    expect(vm.nextAction?.label).toBe("Criar plano de pagamento")
  })

  it("derives nextAction.kind='follow_up' for a novo customer with <=1 submission and a followUp target", () => {
    const followUp = {
      submissionId: "00000000-0000-4000-8000-000000000ccc",
      tripGroupId: "00000000-0000-4000-8000-000000000ddd",
    }

    const vm = toCustomerDetailViewModel({
      detail: {
        ...baseDetail,
        customer: {
          ...baseDetail.customer,
          status: "novo",
          submissionsCount: 1,
        },
        followUp,
        wonWithoutPlan: null,
        stats: {
          ...baseDetail.stats,
          submissionsCount: 1,
        },
      },
      now: NOW,
    })

    expect(vm.nextAction?.kind).toBe("follow_up")
    expect(vm.nextAction?.href).toBe(
      `/trips/${followUp.tripGroupId}/submissions?submission=${followUp.submissionId}`
    )
    expect(vm.nextAction?.callout).toBe(false)
    expect(vm.nextAction?.label).toBe("Continuar atendimento")
  })

  it("returns nextAction=null when no signal has a routable target", () => {
    // Recurring customer with no overdue, no won-without-plan, no
    // follow-up target, and recent activity. Pure data surface; the
    // block must render nothing.
    const vm = toCustomerDetailViewModel({
      detail: {
        ...baseDetail,
        stats: { ...baseDetail.stats, lastActivityAt: "2026-07-10T00:00:00.000Z" },
      },
      now: NOW,
    })

    expect(vm.nextAction).toBeNull()
  })

  it("forwards nextAction=null on the view model when upstream derivation returns null", () => {
    const vm = toCustomerDetailViewModel({
      detail: baseDetail,
      now: NOW,
    })
    expect(vm.nextAction).toBeNull()
  })
})

function makeInstallment(overrides: {
  id: string
  dueDate?: string
  effectiveStatus?: "pending" | "paid" | "overdue" | "canceled"
  amountCents?: number
}): CustomerDetail360["installments"][number] {
  return {
    id: overrides.id,
    payment_plan_id: "00000000-0000-4000-8000-0000000000aa",
    position: 1,
    amount_cents: overrides.amountCents ?? 10000,
    paid_amount_cents: null,
    paid_at: null,
    paid_method: null,
    due_date: overrides.dueDate ?? "2026-06-15",
    effective_status: overrides.effectiveStatus ?? "pending",
    status: "pending" as const,
    notes: null,
    receipt_url: null,
    payment_plans: {
      id: "pp-1",
      submission_id: "sub-1",
      total_cents: 50000,
      currency: "BRL",
      payment_method: "pix" as const,
      trip_groups: { id: "00000000-0000-4000-8000-000000000099", name: "Fernando de Noronha" },
      travelers: { id: TRAVELER_ID, full_name: "Maria Silva" },
    },
  } satisfies CustomerDetail360["installments"][number]
}

function makeSubmission(overrides: {
  id?: string
  tripGroupId?: string
  tripName?: string
  tripSlug?: string
  submittedAt?: string
  status?: CustomerDetail360["submissions"][number]["status"]
  tripGroup?: Partial<CustomerDetail360["submissions"][number]["trip_group"]>
}): CustomerDetail360["submissions"][number] {
  const tripGroupId = overrides.tripGroupId ?? "00000000-0000-4000-8000-000000000aaa"
  return {
    id: overrides.id ?? "00000000-0000-4000-8000-000000000001",
    trip_group_id: tripGroupId,
    traveler_id: TRAVELER_ID,
    party_size: 2,
    notes: null,
    status: overrides.status ?? "new",
    custom_field_values: {},
    submitted_at: overrides.submittedAt ?? "2026-06-15T00:00:00.000Z",
    created_at: "",
    updated_at: "",
    source: "public_form" as const,
    created_by_user_id: null,
    travelers: { id: TRAVELER_ID, full_name: "Maria Silva", email: "m@x.com", phone: "11" },
    trip_group: {
      id: tripGroupId,
      name: overrides.tripName ?? "Fernando de Noronha",
      slug: overrides.tripSlug ?? "fernando-de-noronha-2026",
      agency_id: AGENCY_ID,
      departure_date: "",
      return_date: "",
      status: "",
      destination: "",
      total_spots: 0,
      price_per_person_cents: 0,
      ...overrides.tripGroup,
    },
  } satisfies CustomerDetail360["submissions"][number]
}