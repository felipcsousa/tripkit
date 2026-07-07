// @vitest-environment jsdom
import { render, screen, cleanup } from "@testing-library/react"
import { describe, it, expect, afterEach } from "vitest"

afterEach(() => cleanup())

import { LeadDrawerTimeline } from "../lead-drawer-timeline"

const baseEntry = {
  id: "h1",
  from_status: "new" as const,
  to_status: "contacted" as const,
  changed_at: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
  metadata: { contact_method: "whatsapp" } as Record<string, unknown>,
}

describe("LeadDrawerTimeline", () => {
  it("renders the section title 'Histórico' with a counter", () => {
    render(<LeadDrawerTimeline history={[baseEntry]} />)
    expect(screen.getByRole("heading", { level: 3, name: /histórico/i })).toBeInTheDocument()
    expect(screen.getByText("1")).toBeInTheDocument()
  })

  it("renders transition label (from → to)", () => {
    render(<LeadDrawerTimeline history={[baseEntry]} />)
    expect(
      screen.getByText((_content, element) => {
        return (
          element?.tagName === "P" &&
          /novo.*contactado/i.test(element.textContent ?? "")
        )
      })
    ).toBeInTheDocument()
  })

  it("renders a relative timestamp", () => {
    render(<LeadDrawerTimeline history={[baseEntry]} />)
    expect(screen.getByText(/há 3 dias/i)).toBeInTheDocument()
  })

  it("renders metadata chips when present (contact_method)", () => {
    render(<LeadDrawerTimeline history={[baseEntry]} />)
    expect(screen.getByText("WhatsApp")).toBeInTheDocument()
  })

  it("uses '(início)' when from_status is null", () => {
    render(
      <LeadDrawerTimeline
        history={[{ ...baseEntry, from_status: null, to_status: "new" }]}
      />
    )
    expect(screen.getByText(/\(início\)/i)).toBeInTheDocument()
    expect(screen.getByText(/novo/i)).toBeInTheDocument()
  })

  it("renders nothing in the body when history is empty (but still shows the section header)", () => {
    const { container } = render(<LeadDrawerTimeline history={[]} />)
    expect(container.querySelector("h3")).toBeInTheDocument()
    expect(container.querySelector("ol")).not.toBeInTheDocument()
  })
})