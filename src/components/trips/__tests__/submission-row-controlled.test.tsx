// @vitest-environment jsdom

import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"

const { updateAction, showErrorMock, showSuccessMock, refreshMock } = vi.hoisted(() => ({
  updateAction: vi.fn(),
  showErrorMock: vi.fn(),
  showSuccessMock: vi.fn(),
  refreshMock: vi.fn(),
}))

vi.mock("@/domains/leads/actions", () => ({
  updateSubmissionStatusAction: (...args: unknown[]) => updateAction(...args),
}))

vi.mock("@/lib/feedback", () => ({
  showError: (...args: unknown[]) => showErrorMock(...args),
  showSuccess: (...args: unknown[]) => showSuccessMock(...args),
}))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: refreshMock }),
}))

import { SubmissionRow } from "../submission-row"
import type { SubmissionWithTraveler } from "@/domains/leads"

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

function makeSubmission(overrides: Partial<SubmissionWithTraveler> = {}): SubmissionWithTraveler {
  return {
    id: overrides.id ?? "sub-1",
    trip_group_id: overrides.trip_group_id ?? "tg-1",
    traveler_id: overrides.traveler_id ?? "trav-1",
    party_size: overrides.party_size ?? 2,
    notes: overrides.notes ?? null,
    status: overrides.status ?? "new",
    custom_field_values: overrides.custom_field_values ?? {},
    submitted_at: overrides.submitted_at ?? "2026-06-15T15:00:00Z",
    created_at: overrides.created_at ?? "",
    updated_at: overrides.updated_at ?? "",
    source: overrides.source ?? "public_form",
    created_by_user_id: overrides.created_by_user_id ?? null,
    travelers: overrides.travelers ?? {
      id: "trav-1",
      full_name: "Maria Silva",
      email: "maria@example.com",
      phone: "11999998888",
    },
  }
}

describe("SubmissionRow — selection checkbox", () => {
  it("is controlled: reflects the `selected` prop on re-render without a user click", () => {
    const submission = makeSubmission()
    const { container, rerender } = render(
      <SubmissionRow
        submission={submission}
        tripId="tg-1"
        onOpen={() => {}}
        selected={false}
        onToggleSelect={() => {}}
      />,
    )
    const checkbox = container.querySelector('input[type="checkbox"]') as HTMLInputElement
    expect(checkbox).not.toBeNull()
    expect(checkbox.checked).toBe(false)

    rerender(
      <SubmissionRow
        submission={submission}
        tripId="tg-1"
        onOpen={() => {}}
        selected={true}
        onToggleSelect={() => {}}
      />,
    )
    expect(checkbox.checked).toBe(true)
  })

  it("wraps the checkbox in a label sized for a 44px mobile touch target", () => {
    const { container } = render(
      <SubmissionRow
        submission={makeSubmission()}
        tripId="tg-1"
        onOpen={() => {}}
        selected={false}
        onToggleSelect={() => {}}
      />,
    )
    const checkbox = container.querySelector('input[type="checkbox"]') as HTMLInputElement
    const wrapper = checkbox.closest("label")
    expect(wrapper).not.toBeNull()
    expect(wrapper?.className).toMatch(/min-h-11/)
    expect(wrapper?.className).toMatch(/min-w-11/)
  })

  it("uses the traveler's full name (not the id) in the aria-label", () => {
    render(
      <SubmissionRow
        submission={makeSubmission({ id: "s1" })}
        tripId="tg-1"
        onOpen={() => {}}
        selected={false}
        onToggleSelect={() => {}}
      />,
    )
    expect(
      screen.getByRole("checkbox", { name: /selecionar maria silva/i }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole("checkbox", { name: /selecionar s1/i }),
    ).not.toBeInTheDocument()
  })
})
