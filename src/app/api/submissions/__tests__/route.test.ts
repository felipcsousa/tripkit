import { describe, it, expect, vi, beforeEach } from "vitest"

const {
  mockSelectFormFieldsByTrip,
  mockGetSubmission,
  mockGetOtherSubmissionsForTraveler,
  mockGetStatusHistory,
  mockGetClaims,
} = vi.hoisted(() => ({
  mockSelectFormFieldsByTrip: vi.fn(),
  mockGetSubmission: vi.fn(),
  mockGetOtherSubmissionsForTraveler: vi.fn(),
  mockGetStatusHistory: vi.fn(),
  mockGetClaims: vi.fn(),
}))

vi.mock("@/domains/trips/repositories/form-fields", () => ({
  selectFormFieldsByTrip: mockSelectFormFieldsByTrip,
}))
vi.mock("@/domains/leads/services/submissions", () => ({
  getSubmission: mockGetSubmission,
  getOtherSubmissionsForTraveler: mockGetOtherSubmissionsForTraveler,
  getStatusHistory: mockGetStatusHistory,
}))
vi.mock("@/integrations/supabase/server", () => ({
  createClient: () => Promise.resolve({ auth: { getClaims: mockGetClaims } }),
}))

import { GET } from "../[submissionId]/route"

describe("GET /api/submissions/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockGetClaims.mockResolvedValue({ data: { claims: { sub: "u-1" } } })
    mockGetSubmission.mockResolvedValue({
      id: "s-1",
      trip_group_id: "t-1",
      traveler_id: "tr-1",
      status: "new",
      party_size: 1,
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
    })
    mockGetOtherSubmissionsForTraveler.mockResolvedValue([])
    mockGetStatusHistory.mockResolvedValue([])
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

  it("returns 401 when unauthenticated", async () => {
    mockGetClaims.mockResolvedValue({ data: { claims: null } })
    const res = await GET(new Request("http://x"), {
      params: Promise.resolve({ submissionId: "s-1" }),
    })
    expect(res.status).toBe(401)
  })

  it("returns 404 when the submission lookup throws", async () => {
    mockGetSubmission.mockRejectedValue(new Error("not found"))
    const res = await GET(new Request("http://x"), {
      params: Promise.resolve({ submissionId: "missing" }),
    })
    expect(res.status).toBe(404)
  })
})
