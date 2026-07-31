// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach } from "vitest"

import { render, screen, fireEvent, act } from "@testing-library/react"

import { makeFormField } from "@/components/trips/__tests__/form-field-fixtures"

const submissionsDrawerSpy = vi.fn()
const replaceSpy = vi.fn()
const refreshSpy = vi.fn()
const pathnameSpy = vi.fn(() => "/trips/tg-1/submissions")

vi.mock("@/components/trips/submissions-drawer", () => ({
  SubmissionsDrawer: (props: {
    submissionId: string | null
    onClose: () => void
  }) => {
    submissionsDrawerSpy(props)
    return null
  },
}))

vi.mock("@/components/trips/submission-row", () => ({
  SubmissionRow: (props: {
    submission: { id: string }
    onOpen: (id: string) => void
  }) => (
    <li>
      <button onClick={() => props.onOpen(props.submission.id)}>
        open {props.submission.id}
      </button>
    </li>
  ),
}))

vi.mock("@/components/trips/submissions-bulk-action-bar", () => ({
  SubmissionsBulkActionBar: () => null,
}))

vi.mock("@/components/leads/manual-lead-drawer", () => ({
  ManualLeadDrawer: () => null,
}))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: refreshSpy, replace: replaceSpy }),
  usePathname: () => pathnameSpy(),
}))

import { SubmissionsTab } from "../SubmissionsTab"
import type { SubmissionWithTraveler } from "@/domains/leads"

function makeSubmission(
  overrides: Partial<SubmissionWithTraveler>
): SubmissionWithTraveler {
  return {
    id: overrides.id ?? "sub-1",
    trip_group_id: overrides.trip_group_id ?? "tg-1",
    traveler_id: overrides.traveler_id ?? "trav-1",
    party_size: overrides.party_size ?? 2,
    notes: overrides.notes ?? null,
    status: overrides.status ?? "new",
    custom_field_values: overrides.custom_field_values ?? {},
    submitted_at: overrides.submitted_at ?? "2026-06-15T00:00:00.000Z",
    created_at: overrides.created_at ?? "",
    updated_at: overrides.updated_at ?? "",
    source: overrides.source ?? "public_form",
    created_by_user_id: overrides.created_by_user_id ?? null,
    travelers: overrides.travelers ?? {
      id: "trav-1",
      full_name: "Maria Silva",
      email: "maria@example.com",
      phone: "11",
    },
  }
}

const baseProps = {
  tripId: "tg-1",
  initialSubmissions: [] as SubmissionWithTraveler[],
  tripStatus: "draft" as const,
  canCreateManual: true,
  formFields: [makeFormField({ id: "f1" })],
}

beforeEach(() => {
  submissionsDrawerSpy.mockReset()
  replaceSpy.mockReset()
  refreshSpy.mockReset()
  pathnameSpy.mockReset()
  pathnameSpy.mockReturnValue("/trips/tg-1/submissions")
})

describe("<SubmissionsTab /> — deep-link URL state (slice C)", () => {
  it("opens the drawer on mount when initialSubmissionId is provided", () => {
    render(
      <SubmissionsTab
        {...baseProps}
        initialSubmissions={[makeSubmission({ id: "sub-a" })]}
        initialSubmissionId="sub-a"
      />,
    )
    const lastCall = submissionsDrawerSpy.mock.calls.at(-1)?.[0] as {
      submissionId: string | null
    }
    expect(lastCall?.submissionId).toBe("sub-a")
  })

  it("does not open the drawer on mount when initialSubmissionId is undefined", () => {
    render(
      <SubmissionsTab
        {...baseProps}
        initialSubmissions={[makeSubmission({ id: "sub-a" })]}
      />,
    )
    const lastCall = submissionsDrawerSpy.mock.calls.at(-1)?.[0] as {
      submissionId: string | null
    }
    expect(lastCall?.submissionId).toBeNull()
  })

  it("calls router.replace with ?submission=<id> when opening a row via interaction", () => {
    render(
      <SubmissionsTab
        {...baseProps}
        initialSubmissions={[makeSubmission({ id: "sub-x" })]}
      />,
    )
    replaceSpy.mockClear()
    fireEvent.click(screen.getByText(/open sub-x/))
    expect(replaceSpy).toHaveBeenCalled()
    const [url, options] = replaceSpy.mock.calls[0] as [string, { scroll?: boolean }]
    expect(url).toBe("/trips/tg-1/submissions?submission=sub-x")
    expect(options).toEqual({ scroll: false })
  })

  it("calls router.replace with the pathname (no query) when closing the drawer", () => {
    render(
      <SubmissionsTab
        {...baseProps}
        initialSubmissions={[makeSubmission({ id: "sub-x" })]}
        initialSubmissionId="sub-x"
      />,
    )
    replaceSpy.mockClear()
    refreshSpy.mockClear()
    const lastCall = submissionsDrawerSpy.mock.calls.at(-1)?.[0] as {
      onClose: () => void
    }
    lastCall.onClose()
    expect(replaceSpy).toHaveBeenCalled()
    const [url, options] = replaceSpy.mock.calls[0] as [string, { scroll?: boolean }]
    expect(url).toBe("/trips/tg-1/submissions")
    expect(options).toEqual({ scroll: false })
    // Existing behavior preserved: refresh runs after close.
    expect(refreshSpy).toHaveBeenCalled()
  })

  it("preserves the status filter in the URL when opening and closing a row", async () => {
    render(
      <SubmissionsTab
        {...baseProps}
        initialStatusFilter="lost"
        initialSubmissions={[
          makeSubmission({ id: "sub-new", status: "new" }),
          makeSubmission({ id: "sub-lost", status: "lost" }),
        ]}
      />,
    )

    replaceSpy.mockClear()
    fireEvent.click(screen.getByText(/open sub-lost/))
    expect(replaceSpy).toHaveBeenCalledWith(
      "/trips/tg-1/submissions?status=lost&submission=sub-lost",
      { scroll: false },
    )

    const drawerProps = submissionsDrawerSpy.mock.calls.at(-1)?.[0] as {
      onClose: () => void
    }
    await act(async () => {
      drawerProps.onClose()
    })

    const lastReplaceUrl = replaceSpy.mock.calls.at(-1)?.[0]
    expect(lastReplaceUrl).toBe("/trips/tg-1/submissions?status=lost")
    expect(screen.getByText(/open sub-lost/)).toBeInTheDocument()
    expect(screen.queryByText(/open sub-new/)).not.toBeInTheDocument()
  })

  it("URL-encodes any submission id safely (no raw user-controlled URL fragments)", () => {
    pathnameSpy.mockReturnValue("/trips/tg-1/submissions")
    render(
      <SubmissionsTab
        {...baseProps}
        initialSubmissions={[makeSubmission({ id: "sub with space&symbols" })]}
      />,
    )
    replaceSpy.mockClear()
    fireEvent.click(screen.getByText(/open sub with space&symbols/))
    expect(replaceSpy).toHaveBeenCalled()
    const [url] = replaceSpy.mock.calls[0] as [string]
    // The id must be encoded, not interpolated raw (defends XSS via
    // a malicious ?submission=<script>...</script> payload).
    // URLSearchParams encodes spaces as `+` (application/x-www-form-urlencoded).
    expect(url).not.toContain("sub with space&symbols")
    expect(url).toMatch(/sub(\+|%20)with/)
  })

  it("never calls router.push (URL state uses replace only — back-button returns to the previous real route, not the drawer)", () => {
    render(
      <SubmissionsTab
        {...baseProps}
        initialSubmissions={[
          makeSubmission({ id: "sub-1" }),
          makeSubmission({ id: "sub-2" }),
        ]}
      />,
    )
    // Open then close.
    fireEvent.click(screen.getByText(/open sub-1/))
    const afterOpen = submissionsDrawerSpy.mock.calls.at(-1)?.[0] as {
      onClose: () => void
    }
    afterOpen.onClose()
    fireEvent.click(screen.getByText(/open sub-2/))
    const afterReopen = submissionsDrawerSpy.mock.calls.at(-1)?.[0] as {
      onClose: () => void
    }
    afterReopen.onClose()

    // The mocked router has only refresh + replace. A `push` call
    // would have to be present on the mock for it to be called, so
    // the absence of `push` in the router shape is a sufficient
    // structural check. We additionally verify that the spy was
    // only invoked with `replace`.
    const allCalls = replaceSpy.mock.calls.map((c) => c[0])
    expect(allCalls).toContain("/trips/tg-1/submissions?submission=sub-1")
    expect(allCalls).toContain("/trips/tg-1/submissions?submission=sub-2")
    expect(allCalls.filter((u) => u === "/trips/tg-1/submissions").length).toBeGreaterThanOrEqual(2)
  })
})