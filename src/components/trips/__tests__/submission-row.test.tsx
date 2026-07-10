// @vitest-environment jsdom

import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { ComponentProps } from "react"
import type { LeadStatusTransitionController } from "@/components/leads/lead-status-transition-controller"

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  controllerMock.mockReset()
  controllerProps = null
})

const { refreshMock } = vi.hoisted(() => ({
  refreshMock: vi.fn(),
}))

type ControllerProps = ComponentProps<typeof LeadStatusTransitionController>

let controllerProps: ControllerProps | null = null
const controllerMock = vi.fn((props: ControllerProps) => {
  controllerProps = props
  return (
    <button type="button" aria-label={props.triggerAriaLabel} className={props.triggerClassName}>
      {props.triggerContent}
    </button>
  )
})

vi.mock("@/components/leads/lead-status-transition-controller", () => ({
  LeadStatusTransitionController: (props: ControllerProps) => controllerMock(props),
}))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: refreshMock }),
}))

import { SubmissionRow } from "../submission-row"

const baseSubmission = {
  id: "sub-1",
  trip_group_id: "trip-1",
  traveler_id: "tr-1",
  party_size: 2,
  notes: null,
  status: "new" as const,
  custom_field_values: {},
  submitted_at: "2026-06-15T15:00:00Z",
  created_at: "2026-06-15T15:00:00Z",
  updated_at: "2026-06-15T15:00:00Z",
  source: "public_form" as const,
  created_by_user_id: null,
  travelers: { id: "tr-1", full_name: "Maria Silva", email: "maria@example.com", phone: "11999998888" },
}

describe("SubmissionRow", () => {
  it("renders the traveler's name, status badge, and contact info", () => {
    render(
      <SubmissionRow submission={baseSubmission} onOpen={() => {}} />,
    )
    expect(screen.getByText("Maria Silva")).toBeInTheDocument()
    expect(screen.getByText("maria@example.com")).toBeInTheDocument()
    expect(screen.getByText("11999998888")).toBeInTheDocument()
  })

  it("opens the submission when the main button is clicked", async () => {
    const onOpen = vi.fn()
    const user = userEvent.setup()
    render(
      <SubmissionRow submission={baseSubmission} onOpen={onOpen} />,
    )
    await user.click(screen.getByText("Maria Silva"))
    expect(onOpen).toHaveBeenCalledWith("sub-1")
  })

  it("shows a WhatsApp link with the proper wa.me URL", () => {
    render(
      <SubmissionRow submission={baseSubmission} onOpen={() => {}} />,
    )
    const waLink = screen.getByLabelText(/abrir conversa no whatsapp/i)
    expect(waLink).toHaveAttribute("href")
    expect(waLink.getAttribute("href")).toMatch(/^https:\/\/wa\.me\/55\d+/)
    expect(waLink).toHaveAttribute("target", "_blank")
  })

  it("renders custom field count as an editorial mono detail (↳ N respostas)", () => {
    render(
      <SubmissionRow
        submission={{ ...baseSubmission, custom_field_values: { a: 1, b: 2 } }}
        onOpen={() => {}}
      />,
    )
    // DESIGN.md voice: "custom" is implementation language; the editorial
    // detail is "↳ N respostas" in mono italic.
    const detail = screen.getByText(/2 respostas/)
    expect(detail).toBeInTheDocument()
    expect(detail.className).toMatch(/font-mono/)
  })

  it("wires LeadStatusTransitionController with locked list props", () => {
    render(
      <SubmissionRow submission={baseSubmission} onOpen={() => {}} />,
    )
    expect(controllerMock).toHaveBeenCalled()
    expect(controllerProps).toMatchObject({
      submissionId: "sub-1",
      travelerFirstName: "Maria",
      currentStatus: "new",
      activePlanState: "unknown",
      triggerAriaLabel: "Mais ações",
    })
    expect(controllerProps?.triggerClassName).toMatch(/min-h-11/)
    expect(controllerProps?.onComplete).toEqual(expect.any(Function))
  })

  it("shows the status-transition trigger for won leads", () => {
    render(
      <SubmissionRow
        submission={{ ...baseSubmission, status: "won" }}
        onOpen={() => {}}
      />,
    )
    expect(screen.getByRole("button", { name: /mais ações/i })).toBeInTheDocument()
    expect(controllerProps).toMatchObject({
      currentStatus: "won",
      activePlanState: "unknown",
    })
  })

  it("refreshes the router when the controller completes", async () => {
    render(
      <SubmissionRow submission={baseSubmission} onOpen={() => {}} />,
    )
    await controllerProps!.onComplete?.()
    expect(refreshMock).toHaveBeenCalledTimes(1)
  })

  it("applies a soft terracota tint WITHOUT a side-stripe for lost leads", () => {
    // DESIGN.md §6 + parent Impeccable skill: border-l-* > 1px as accent on
    // list items is banned. The Perdido badge already carries the semantic;
    // the row keeps a muted terracota wash but must NOT add a left stripe.
    const { container } = render(
      <SubmissionRow
        submission={{ ...baseSubmission, status: "lost" }}
        onOpen={() => {}}
      />,
    )
    const row = container.querySelector('[data-status="lost"]') as HTMLElement
    expect(row).not.toBeNull()
    expect(row.className).not.toMatch(/border-l-2/)
    expect(row.className).not.toMatch(/border-accent-terracota-line/)
    expect(row.className).toMatch(/bg-accent-terracota-soft/)
  })

  it("applies no decorative left-border or conditional padding shift for new leads", () => {
    // The previous conditional `pl-3.5` misaligned new rows relative to
    // non-new/non-lost rows. Removed; status badge carries the semantic.
    const { container } = render(
      <SubmissionRow
        submission={{ ...baseSubmission, status: "new" }}
        onOpen={() => {}}
      />,
    )
    const row = container.querySelector('[data-status="new"]') as HTMLElement
    expect(row.className).not.toMatch(/border-l-2/)
    expect(row.className).not.toMatch(/border-primary/)
    expect(row.className).not.toMatch(/\bpl-3\.5\b/)
  })

  it("recedes won leads with reduced opacity", () => {
    const { container } = render(
      <SubmissionRow
        submission={{ ...baseSubmission, status: "won" }}
        onOpen={() => {}}
      />,
    )
    const row = container.querySelector('[data-status="won"]') as HTMLElement
    expect(row.className).toMatch(/opacity-70/)
  })

  it("renders phone and email in mono per the design system Mono rule", () => {
    // DESIGN.md §3: "Mono rule is strict: if it's a number, it's mono.
    // …currency, count, percentage, date, ID, phone." Both phone and email
    // are copy-paste targets and stable identifiers → mono.
    const { container } = render(
      <SubmissionRow submission={baseSubmission} onOpen={() => {}} />,
    )
    const phone = screen.getByText("11999998888")
    const email = screen.getByText("maria@example.com")
    expect(phone.className).toMatch(/font-mono/)
    expect(email.className).toMatch(/font-mono/)
    void container
  })

  it("renders the custom-field count in mono per the design system", () => {
    render(
      <SubmissionRow
        submission={{ ...baseSubmission, custom_field_values: { a: 1 } }}
        onOpen={() => {}}
      />,
    )
    const pill = screen.getByText(/1 resposta/)
    expect(pill.className).toMatch(/font-mono/)
  })
})
