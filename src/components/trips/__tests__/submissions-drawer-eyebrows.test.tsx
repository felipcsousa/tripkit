// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, waitFor, cleanup } from "@testing-library/react"

import { SubmissionsDrawer } from "@/components/trips/submissions-drawer"
import { fetchedSubmission } from "./submissions-drawer-fixtures"

vi.mock("@/domains/leads/actions", () => ({
  updateSubmissionStatusAction: vi.fn(),
  createLeadNoteAction: vi.fn(),
  updateLeadNoteAction: vi.fn(),
  deleteLeadNoteAction: vi.fn(),
  updateLeadContactAction: vi.fn(),
  updateLeadCustomFieldsAction: vi.fn(),
}))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}))

vi.mock("@/domains/payments/actions", () => ({
  archiveActivePaymentPlanForSubmissionAction: vi.fn(),
}))

vi.mock("@/lib/feedback", () => ({
  showError: vi.fn(),
  showSuccess: vi.fn(),
}))

vi.mock("@/domains/leads", async () => {
  const actual = await vi.importActual<typeof import("@/domains/leads")>("@/domains/leads")
  return actual
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe("SubmissionsDrawer — eyebrow dedupe (docs/design.md §6 Don't)", () => {
  // The locked eyebrow class (Manrope 600 / 11px / 0.2em tracking /
  // uppercase / muted foreground). design.md §6 enforces "at most one
  // tracked eyebrow per logical section" — extra section headings use
  // a Manrope group label or Fraunces Headline role instead.
  // Word boundaries don't survive Tailwind's `[arbitrary]` bracket
  // suffix (the `]` is a non-word char so `\b` after `]` fails), so
  // we anchor on the class-start side only and rely on the order-
  // independent substring check below to keep this robust.
  const trackedEyebrowTokens = [
    "text-[11px]",
    "font-semibold",
    "uppercase",
    "tracking-[0.2em]",
    "text-muted-foreground",
  ]

  function countTrackedEyebrows(root: Element | null): number {
    if (!root) return 0
    const all = root.querySelectorAll("[class]")
    let count = 0
    for (const el of Array.from(all)) {
      const cn = String(el.className ?? "")
      if (trackedEyebrowTokens.every((tok) => cn.includes(tok))) count++
    }
    return count
  }

  it("renders the answers section heading as a Manrope group label (no tracked eyebrow, no Fraunces headline)", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        submission: {
          ...fetchedSubmission,
          custom_field_values: { "f-ans": "Aventura com snorkel" },
        },
        others: [],
        history: [],
        notes: [],
        formFields: [{ id: "f-ans", label: "Algo", type: "short_text", options: null }],
      }),
    } as Response)

    render(
      <SubmissionsDrawer
        tripId="trip-uuid-1234567890abcdef"
        submissionId="sub-1"
        onClose={vi.fn()}
      />
    )

    await waitFor(() => {
      expect(screen.getByText("Algo")).toBeInTheDocument()
    })

    const section = document.body.querySelector(
      "[data-testid='submissions-drawer-answers-section']"
    )
    expect(section).not.toBeNull()
    // G3 contract: drawer section chrome uses the Manrope group label
    // (`text-sm font-medium text-muted-foreground`) instead of the
    // tracked uppercase eyebrow. The "Respostas" heading is grouped
    // field chrome, not an editorial title — Fraunces Headline role
    // stays reserved for editorial h2s.
    expect(countTrackedEyebrows(section)).toBe(0)
    expect(section?.querySelector("h3.font-display")).toBeNull()
    const heading = section?.querySelector("h3")
    expect(heading?.textContent).toBe("Respostas")
    const hcn = String(heading?.className ?? "")
    expect(hcn).toContain("text-sm")
    expect(hcn).toContain("font-medium")
    expect(hcn).toContain("text-muted-foreground")
    expect(hcn).not.toContain("uppercase")
    expect(hcn).not.toContain("tracking-[0.2em]")
  })

  it("renders the others section heading as a Manrope group label (not tracked, not Fraunces)", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        submission: fetchedSubmission,
        others: [
          {
            id: "s-other",
            trip_group_id: "t-other",
            status: "lost",
            submitted_at: "2026-06-10T10:00:00Z",
            trip_groups: { name: "Outro pacote", slug: "outro", agency_id: "a-1" },
          },
        ],
        history: [],
        notes: [],
      }),
    } as Response)

    render(
      <SubmissionsDrawer
        tripId="trip-uuid-1234567890abcdef"
        submissionId="sub-1"
        onClose={vi.fn()}
      />
    )

    await waitFor(() => {
      expect(screen.getByText("Outro pacote")).toBeInTheDocument()
    })

    const section = document.body.querySelector(
      "[data-testid='submissions-drawer-others-section']"
    )
    expect(section).not.toBeNull()
    // "Outras viagens" is a Manrope group label, not a tracked eyebrow
    // and not a Fraunces Headline role. The Fraunces Headline role is
    // reserved for editorial section H2, hero-metric context lines, and
    // InsightCallout headlines (docs/design.md §3). The drawer h3 is
    // grouped form/section chrome, not an editorial title — the
    // Manrope group label is the correct fit (matches the Lost branch
    // label in the dropdown tests).
    expect(countTrackedEyebrows(section)).toBe(0)
    expect(section?.querySelector("h3.font-display")).toBeNull()
    const heading = section?.querySelector("h3")
    expect(heading?.textContent).toBe("Outras viagens")
    const hcn = String(heading?.className ?? "")
    expect(hcn).toContain("text-sm")
    expect(hcn).toContain("font-medium")
    expect(hcn).toContain("text-muted-foreground")
    expect(hcn).not.toContain("uppercase")
    expect(hcn).not.toContain("tracking-[0.2em]")
  })
})