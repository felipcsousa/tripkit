import { describe, it, expect, vi, beforeEach } from "vitest"

const {
  mockSelectFormFieldsByTrip,
  mockSelectSubmissionForDrawer,
  mockSelectSubmissionsByTraveler,
  mockSelectStatusHistory,
  mockSelectPaymentPlanBundle,
  mockSelectNotesBySubmission,
  mockGetClaims,
  mockSelectUserNamesByIds,
} = vi.hoisted(() => ({
  mockSelectFormFieldsByTrip: vi.fn(),
  mockSelectSubmissionForDrawer: vi.fn(),
  mockSelectSubmissionsByTraveler: vi.fn(),
  mockSelectStatusHistory: vi.fn(),
  mockSelectPaymentPlanBundle: vi.fn(),
  mockSelectNotesBySubmission: vi.fn(),
  mockGetClaims: vi.fn(),
  mockSelectUserNamesByIds: vi.fn(),
}))

vi.mock("@/domains/trips/repositories/form-fields", () => ({
  selectFormFieldsByTrip: mockSelectFormFieldsByTrip,
}))
vi.mock("@/domains/leads/repositories/submissions", () => ({
  selectSubmissionForDrawer: mockSelectSubmissionForDrawer,
  selectSubmissionsByTraveler: mockSelectSubmissionsByTraveler,
}))
vi.mock("@/domains/leads/repositories/status-history", () => ({
  selectStatusHistory: mockSelectStatusHistory,
}))
vi.mock("@/domains/leads/repositories/lead-notes", () => ({
  selectNotesBySubmission: mockSelectNotesBySubmission,
}))
vi.mock("@/domains/leads/repositories/profiles", () => ({
  selectUserNamesByIds: mockSelectUserNamesByIds,
}))
vi.mock("@/domains/payments/repositories/payment-plans", () => ({
  selectPaymentPlanBundleForSubmission: mockSelectPaymentPlanBundle,
}))
vi.mock("@/integrations/supabase/server", () => ({
  createClient: () =>
    Promise.resolve({
      auth: { getClaims: mockGetClaims },
    }),
}))

import { GET } from "../[submissionId]/route"

const SUBMISSION_BASE = {
  id: "s-1",
  trip_group_id: "t-1",
  traveler_id: "tr-1",
  status: "new",
  notes: null,
  custom_field_values: { "f-uuid-1": "Vegetariano" },
  submitted_at: "2026-06-15T00:00:00Z",
  created_at: "2026-06-15T00:00:00Z",
  updated_at: "2026-06-15T00:00:00Z",
  travelers: {
    id: "tr-1",
    full_name: "Maria Souza",
    email: "maria@example.com",
    phone: "+5511999999999",
  },
}

describe("GET /api/submissions/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockGetClaims.mockResolvedValue({ data: { claims: { sub: "u-1" } } })
    mockSelectSubmissionForDrawer.mockResolvedValue({
      submission: SUBMISSION_BASE,
      agencyId: "ag-1",
    })
    mockSelectSubmissionsByTraveler.mockResolvedValue([])
    mockSelectStatusHistory.mockResolvedValue([])
    mockSelectPaymentPlanBundle.mockResolvedValue({
      activePlan: null,
      archivedPlans: [],
    })
    mockSelectNotesBySubmission.mockResolvedValue([])
    mockSelectUserNamesByIds.mockResolvedValue({})
    mockSelectFormFieldsByTrip.mockResolvedValue([
      {
        id: "f-uuid-1",
        label: "Restrição alimentar",
        type: "short_text",
        options: null,
      },
    ])
  })

  it("includes formFields in the response mapped to {id,label,type,options}", async () => {
    const res = await GET(new Request("http://x"), {
      params: Promise.resolve({ submissionId: "s-1" }),
    })
    const json = await res.json()
    expect(json.formFields).toEqual([
      { id: "f-uuid-1", label: "Restrição alimentar", type: "short_text", options: null },
    ])
  })

  it("fetches formFields for the submission's trip_group_id", async () => {
    await GET(new Request("http://x"), {
      params: Promise.resolve({ submissionId: "s-1" }),
    })
    expect(mockSelectFormFieldsByTrip).toHaveBeenCalledWith("t-1")
  })

  it("includes paymentPlan bundle scoped by the submission's agency_id", async () => {
    mockSelectPaymentPlanBundle.mockResolvedValueOnce({
      activePlan: { id: "pp-1", total_cents: 480_000, payment_installments: [] },
      archivedPlans: [],
    })
    const res = await GET(new Request("http://x"), {
      params: Promise.resolve({ submissionId: "s-1" }),
    })
    const json = await res.json()
    expect(json.paymentPlan).toEqual({
      activePlan: expect.objectContaining({ id: "pp-1" }),
      archivedPlans: [],
    })
    expect(mockSelectPaymentPlanBundle).toHaveBeenCalledWith("s-1", "ag-1")
  })

  it("includes notes[] in the response", async () => {
    mockSelectNotesBySubmission.mockResolvedValueOnce([
      {
        id: "n-1",
        submission_id: "s-1",
        author_user_id: null,
        body: "hello",
        created_at: "2026-07-07T10:00:00Z",
        updated_at: "2026-07-07T10:00:00Z",
      },
    ])
    const res = await GET(new Request("http://x"), {
      params: Promise.resolve({ submissionId: "s-1" }),
    })
    const json = await res.json()
    expect(json.notes).toHaveLength(1)
    expect(json.notes[0]).toMatchObject({ id: "n-1", body: "hello" })
    expect(mockSelectNotesBySubmission).toHaveBeenCalledWith("s-1")
  })

  it("returns a userNames map covering note authors and transition changers", async () => {
    mockSelectNotesBySubmission.mockResolvedValueOnce([
      {
        id: "n-1",
        submission_id: "s-1",
        author_user_id: "u-author",
        body: "hello",
        created_at: "2026-07-07T10:00:00Z",
        updated_at: "2026-07-07T10:00:00Z",
      },
    ])
    mockSelectStatusHistory.mockResolvedValueOnce([
      {
        id: "h-1",
        submission_id: "s-1",
        from_status: "new",
        to_status: "contacted",
        changed_by_user_id: "u-changer",
        changed_at: "2026-07-07T11:00:00Z",
        metadata: null,
      },
    ])
    mockSelectUserNamesByIds.mockResolvedValueOnce({
      "u-author": "Maria Author",
      "u-changer": "João Changer",
    })

    const res = await GET(new Request("http://x"), {
      params: Promise.resolve({ submissionId: "s-1" }),
    })
    const json = await res.json()
    expect(json.userNames).toEqual({
      "u-author": "Maria Author",
      "u-changer": "João Changer",
    })
    // The lookup is scoped to the unique set of ids collected from
    // both notes and history.
    expect(mockSelectUserNamesByIds).toHaveBeenCalledWith(["u-author", "u-changer"])
  })

  it("omits user_ids from userNames when the profile lookup misses them", async () => {
    mockSelectNotesBySubmission.mockResolvedValueOnce([
      {
        id: "n-1",
        submission_id: "s-1",
        author_user_id: "u-missing",
        body: "hello",
        created_at: "2026-07-07T10:00:00Z",
        updated_at: "2026-07-07T10:00:00Z",
      },
    ])
    mockSelectUserNamesByIds.mockResolvedValueOnce({})

    const res = await GET(new Request("http://x"), {
      params: Promise.resolve({ submissionId: "s-1" }),
    })
    const json = await res.json()
    expect(json.userNames).toEqual({})
  })

  it("returns an empty userNames map when notes and history have no author ids", async () => {
    const res = await GET(new Request("http://x"), {
      params: Promise.resolve({ submissionId: "s-1" }),
    })
    const json = await res.json()
    expect(json.userNames).toEqual({})
    expect(mockSelectUserNamesByIds).toHaveBeenCalledWith([])
  })

  it("returns 401 when unauthenticated", async () => {
    mockGetClaims.mockResolvedValue({ data: { claims: null } })
    const res = await GET(new Request("http://x"), {
      params: Promise.resolve({ submissionId: "s-1" }),
    })
    expect(res.status).toBe(401)
  })

  it("returns 404 when selectSubmissionForDrawer returns null", async () => {
    mockSelectSubmissionForDrawer.mockResolvedValueOnce(null)
    const res = await GET(new Request("http://x"), {
      params: Promise.resolve({ submissionId: "missing" }),
    })
    expect(res.status).toBe(404)
  })

  it("returns 403 on RLS denial (42501) so the client knows to log out, not retry", async () => {
    mockSelectSubmissionForDrawer.mockRejectedValueOnce({
      code: "42501",
      message: "permission denied",
    })
    const res = await GET(new Request("http://x"), {
      params: Promise.resolve({ submissionId: "forbidden" }),
    })
    expect(res.status).toBe(403)
    const json = await res.json()
    expect(json.error).toBe("forbidden")
  })

  it("returns 500 for unknown failures (network, etc)", async () => {
    mockSelectSubmissionForDrawer.mockRejectedValueOnce(
      new Error("connection timeout"),
    )
    const res = await GET(new Request("http://x"), {
      params: Promise.resolve({ submissionId: "missing" }),
    })
    expect(res.status).toBe(500)
  })
})
