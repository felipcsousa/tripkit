import { describe, it, expect, vi, beforeEach } from "vitest"

const createClientMock = vi.fn()
const getCurrentUserIdMock = vi.fn()
const revalidatePathMock = vi.fn()
const revalidateTagMock = vi.fn()

vi.mock("server-only", () => ({}))

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => revalidatePathMock(...args),
  revalidateTag: (...args: unknown[]) => revalidateTagMock(...args),
}))

vi.mock("@/integrations/supabase/server", () => ({
  createClient: () => createClientMock(),
}))

vi.mock("@/domains/_shared/current-agency", () => ({
  getCurrentUserId: () => getCurrentUserIdMock(),
}))

import { bulkUpdateSubmissionStatusAction } from "../actions"

const TRIP_ID = "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11"
const SUB_1 = "11111111-1111-4111-8111-111111111111"
const SUB_2 = "22222222-2222-4222-8222-222222222222"

function setupSupabaseMock() {
  const inResult = { data: [{ id: SUB_1, status: "new" }], error: null }
  const updateResult = { error: null }
  const insertResult = { error: null }

  const inFn = vi.fn().mockResolvedValue(inResult)
  const eqUpdate = vi.fn().mockResolvedValue(updateResult)
  const update = vi.fn().mockReturnValue({ eq: eqUpdate })
  const insert = vi.fn().mockResolvedValue(insertResult)
  const select = vi.fn().mockReturnValue({ in: inFn })
  const from = vi.fn().mockImplementation((table: string) => {
    if (table === "trip_submissions") {
      return { select, update }
    }
    if (table === "submission_status_history") {
      return { insert }
    }
    return {}
  })
  createClientMock.mockResolvedValue({ from })
  return { from, inFn, update, insert, eqUpdate }
}

describe("bulkUpdateSubmissionStatusAction (regression: validate inputs, no raw throws)", () => {
  beforeEach(() => {
    createClientMock.mockReset()
    getCurrentUserIdMock.mockReset()
    revalidatePathMock.mockReset()
    revalidateTagMock.mockReset()
    getCurrentUserIdMock.mockResolvedValue("user-1")
  })

  it("rejects an empty submissionIds array with a localized error (and never touches the DB)", async () => {
    await expect(
      bulkUpdateSubmissionStatusAction([], "contacted", TRIP_ID)
    ).rejects.toThrow(/selecao invalida/i)
    expect(createClientMock).not.toHaveBeenCalled()
  })

  it("rejects a tripId that is not a UUID", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    await expect(
      bulkUpdateSubmissionStatusAction([SUB_1], "contacted", "not-a-uuid")
    ).rejects.toThrow(/selecao invalida/i)
    expect(createClientMock).not.toHaveBeenCalled()
    consoleSpy.mockRestore()
  })

  it("rejects a toStatus that is not in the allowed enum", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    await expect(
      bulkUpdateSubmissionStatusAction([SUB_1], "definitely-not-a-status", TRIP_ID)
    ).rejects.toThrow(/selecao invalida/i)
    expect(createClientMock).not.toHaveBeenCalled()
    consoleSpy.mockRestore()
  })

  it("rejects an oversized submissionIds array (DoS guard, max 200 per call)", async () => {
    const oversized = Array.from(
      { length: 201 },
      (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`
    )
    // Pad to keep it a valid v4 shape
    const padded = oversized.map((id) =>
      id.replace(/0000-0000-0000-000000000000$/, "0000-000000000000")
    )
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    await expect(
      bulkUpdateSubmissionStatusAction(padded, "contacted", TRIP_ID)
    ).rejects.toThrow(/selecao invalida/i)
    expect(createClientMock).not.toHaveBeenCalled()
    consoleSpy.mockRestore()
  })

  it("accepts a valid bulk payload and revalidates the trip path and metric tags", async () => {
    setupSupabaseMock()
    await bulkUpdateSubmissionStatusAction([SUB_1, SUB_2], "contacted", TRIP_ID)
    expect(revalidatePathMock).toHaveBeenCalledWith(`/trips/${TRIP_ID}`, "layout")
    expect(revalidateTagMock).toHaveBeenCalledWith(`metrics:trip:${TRIP_ID}`, "max")
  })

  it("never throws the raw Supabase error to the caller (logs server-side instead)", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    // Make .from("trip_submissions").select().in() return an error
    const inFn = vi.fn().mockResolvedValue({ data: null, error: { message: "permission denied for table trip_submissions" } })
    const select = vi.fn().mockReturnValue({ in: inFn })
    const from = vi.fn().mockReturnValue({ select })
    createClientMock.mockResolvedValue({ from })

    await expect(
      bulkUpdateSubmissionStatusAction([SUB_1], "contacted", TRIP_ID)
    ).rejects.toThrow(/carregar as submissoes/i)

    // The original "permission denied" text must NOT appear in the thrown error
    await expect(
      bulkUpdateSubmissionStatusAction([SUB_1], "contacted", TRIP_ID)
    ).rejects.not.toThrow(/permission denied/i)
    expect(consoleSpy).toHaveBeenCalled()
    consoleSpy.mockRestore()
  })
})
