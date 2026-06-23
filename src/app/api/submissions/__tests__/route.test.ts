import { describe, it, expect, vi, beforeEach } from "vitest"

const {
  mockSelectFormFieldsByTrip,
  mockSelectSubmissionById,
  mockSelectSubmissionsByTraveler,
  mockSelectStatusHistory,
  mockGetClaims,
} = vi.hoisted(() => ({
  mockSelectFormFieldsByTrip: vi.fn(),
  mockSelectSubmissionById: vi.fn(),
  mockSelectSubmissionsByTraveler: vi.fn(),
  mockSelectStatusHistory: vi.fn(),
  mockGetClaims: vi.fn(),
}))

vi.mock("@/domains/trips/repositories/form-fields", () => ({
  selectFormFieldsByTrip: mockSelectFormFieldsByTrip,
}))
vi.mock("@/domains/leads/repositories/submissions", () => ({
  selectSubmissionById: mockSelectSubmissionById,
  selectSubmissionsByTraveler: mockSelectSubmissionsByTraveler,
}))
vi.mock("@/domains/leads/repositories/status-history", () => ({
  selectStatusHistory: mockSelectStatusHistory,
}))
vi.mock("@/integrations/supabase/server", () => ({
  createClient: () => Promise.resolve({ auth: { getClaims: mockGetClaims } }),
}))

import { GET } from "../[submissionId]/route"

describe("GET /api/submissions/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockGetClaims.mockResolvedValue({ data: { claims: { sub: "u-1" } } })
    mockSelectSubmissionById.mockResolvedValue({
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
    mockSelectSubmissionsByTraveler.mockResolvedValue([])
    mockSelectStatusHistory.mockResolvedValue([])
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

  it("returns 404 when the submission lookup throws with PGRST116", async () => {
    mockSelectSubmissionById.mockRejectedValueOnce({ code: "PGRST116", message: "not found" })
    const res = await GET(new Request("http://x"), {
      params: Promise.resolve({ submissionId: "missing" }),
    })
    expect(res.status).toBe(404)
  })

  it("returns 403 on RLS denial (42501) so the client knows to log out, not retry", async () => {
    mockSelectSubmissionById.mockRejectedValueOnce({ code: "42501", message: "permission denied" })
    const res = await GET(new Request("http://x"), {
      params: Promise.resolve({ submissionId: "forbidden" }),
    })
    expect(res.status).toBe(403)
    const json = await res.json()
    expect(json.error).toBe("forbidden")
  })

  it("returns 500 for unknown failures (network, etc)", async () => {
    mockSelectSubmissionById.mockRejectedValueOnce(new Error("connection timeout"))
    const res = await GET(new Request("http://x"), {
      params: Promise.resolve({ submissionId: "missing" }),
    })
    expect(res.status).toBe(500)
  })
})
