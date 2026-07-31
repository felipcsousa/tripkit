// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach } from "vitest"

vi.mock("server-only", () => ({}))

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND")
  },
}))

const submissionsTabSpy = vi.fn()

vi.mock("@/views/trips/manage/submissions/SubmissionsTab", () => ({
  SubmissionsTab: (props: Record<string, unknown>) => {
    submissionsTabSpy(props)
    return <div data-testid="submissions-tab-mock" />
  },
}))

vi.mock("@/domains/trips/services/trip-groups", () => ({
  getTripGroup: vi.fn(),
}))

vi.mock("@/domains/leads/services/submissions", () => ({
  listSubmissions: vi.fn(),
}))

vi.mock("@/domains/trips/services/form-fields", () => ({
  getActiveFormFields: vi.fn(),
}))

vi.mock("@/domains/_shared/current-agency", () => ({
  requireAgencyContext: vi.fn(),
  AgencyRoleError: class AgencyRoleError extends Error {},
}))

import { render } from "@testing-library/react"
import { getTripGroup } from "@/domains/trips/services/trip-groups"
import { listSubmissions } from "@/domains/leads/services/submissions"
import { getActiveFormFields } from "@/domains/trips/services/form-fields"
import { requireAgencyContext } from "@/domains/_shared/current-agency"
import TripSubmissionsPage from "../page"

const tripFixture = {
  id: "trip-123",
  status: "draft" as const,
}

const submissionsFixture: never[] = []
const formFieldsFixture: never[] = []

describe("TripSubmissionsPage — deep-link wiring (slice C)", () => {
  beforeEach(() => {
    submissionsTabSpy.mockReset()
    vi.mocked(getTripGroup).mockReset()
    vi.mocked(listSubmissions).mockReset()
    vi.mocked(getActiveFormFields).mockReset()
    vi.mocked(requireAgencyContext).mockReset()

    vi.mocked(getTripGroup).mockResolvedValue(tripFixture as never)
    vi.mocked(listSubmissions).mockResolvedValue(submissionsFixture)
    vi.mocked(getActiveFormFields).mockResolvedValue(formFieldsFixture)
    vi.mocked(requireAgencyContext).mockResolvedValue({ agencyId: "agency-1", userId: "user-1", role: "owner" })
  })

  it("forwards initialSubmissionId from searchParams.submission (string)", async () => {
    const page = await TripSubmissionsPage({
      params: Promise.resolve({ tripId: "trip-123" }),
      searchParams: Promise.resolve({ submission: "abc-123" }),
    })
    render(page)

    expect(submissionsTabSpy).toHaveBeenCalled()
    const lastCall = submissionsTabSpy.mock.calls.at(-1)?.[0] as {
      initialSubmissionId?: string | null
    }
    expect(lastCall?.initialSubmissionId).toBe("abc-123")
  })

  it("forwards initialSubmissionId=null when submission is missing from searchParams", async () => {
    const page = await TripSubmissionsPage({
      params: Promise.resolve({ tripId: "trip-123" }),
      searchParams: Promise.resolve({}),
    })
    render(page)

    const lastCall = submissionsTabSpy.mock.calls.at(-1)?.[0] as {
      initialSubmissionId?: string | null
    }
    expect(lastCall?.initialSubmissionId).toBeNull()
  })

  it("coerces array-shaped submission to its first string only", async () => {
    const page = await TripSubmissionsPage({
      params: Promise.resolve({ tripId: "trip-123" }),
      searchParams: Promise.resolve({ submission: ["first", "second"] }),
    })
    render(page)

    const lastCall = submissionsTabSpy.mock.calls.at(-1)?.[0] as {
      initialSubmissionId?: string | null
    }
    expect(lastCall?.initialSubmissionId).toBe("first")
  })

  it("forwards initialSubmissionId=null when submission is an empty array", async () => {
    const page = await TripSubmissionsPage({
      params: Promise.resolve({ tripId: "trip-123" }),
      searchParams: Promise.resolve({ submission: [] }),
    })
    render(page)

    const lastCall = submissionsTabSpy.mock.calls.at(-1)?.[0] as {
      initialSubmissionId?: string | null
    }
    expect(lastCall?.initialSubmissionId).toBeNull()
  })

  it("forwards a validated initial status filter", async () => {
    const page = await TripSubmissionsPage({
      params: Promise.resolve({ tripId: "trip-123" }),
      searchParams: Promise.resolve({ status: "lost" }),
    })
    render(page)

    const lastCall = submissionsTabSpy.mock.calls.at(-1)?.[0] as {
      initialStatusFilter?: string | null
    }
    expect(lastCall?.initialStatusFilter).toBe("lost")
  })

  it("ignores an unsupported initial status filter", async () => {
    const page = await TripSubmissionsPage({
      params: Promise.resolve({ tripId: "trip-123" }),
      searchParams: Promise.resolve({ status: "pending_followup" }),
    })
    render(page)

    const lastCall = submissionsTabSpy.mock.calls.at(-1)?.[0] as {
      initialStatusFilter?: string | null
    }
    expect(lastCall?.initialStatusFilter).toBeNull()
  })

  it("ignores repeated initial status filters", async () => {
    const page = await TripSubmissionsPage({
      params: Promise.resolve({ tripId: "trip-123" }),
      searchParams: Promise.resolve({ status: ["lost", "new"] }),
    })
    render(page)

    const lastCall = submissionsTabSpy.mock.calls.at(-1)?.[0] as {
      initialStatusFilter?: string | null
    }
    expect(lastCall?.initialStatusFilter).toBeNull()
  })
})