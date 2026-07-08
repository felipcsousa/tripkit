// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { axe } from "vitest-axe"

const { mockCreate, mockUpdate, mockDelete } = vi.hoisted(() => ({
  mockCreate: vi.fn(),
  mockUpdate: vi.fn(),
  mockDelete: vi.fn(),
}))

vi.mock("@/domains/leads/actions", () => ({
  createLeadNoteAction: mockCreate,
  updateLeadNoteAction: mockUpdate,
  deleteLeadNoteAction: mockDelete,
}))

vi.mock("@/lib/feedback", () => ({
  showSuccess: vi.fn(),
  showError: vi.fn(),
  showQuickSuccess: vi.fn(),
}))

import { ActivityTimeline } from "../activity-timeline"
import type { ActivityEntry } from "@/domains/leads"

beforeEach(() => {
  mockCreate.mockResolvedValue({ ok: true, data: undefined })
  mockUpdate.mockResolvedValue({ ok: true, data: undefined })
  mockDelete.mockResolvedValue({ ok: true, data: undefined })
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

const noteEntry = (
  over: Partial<{ id: string; body: string; authorName: string | null; createdAt: string }> = {},
): ActivityEntry => ({
  kind: "note",
  id: "n1",
  body: "Cliente perguntou sobre café da manhã.",
  authorName: "Felipe",
  createdAt: new Date(Date.now() - 60_000).toISOString(),
  ...over,
})

const transitionEntry = (
  over: Partial<{
    id: string
    fromStatus: "new" | "contacted" | null
    toStatus: "new" | "contacted"
    changedAt: string
    metadata: Record<string, unknown> | null
  }> = {},
): ActivityEntry => ({
  kind: "transition",
  id: "h1",
  fromStatus: "new",
  toStatus: "contacted",
  changedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
  changedByName: null,
  metadata: { contact_method: "whatsapp" },
  ...over,
})

describe("ActivityTimeline a11y", () => {
  it("has no axe violations in the default display state with mixed entries", async () => {
    const { container } = render(
      <ActivityTimeline
        activity={[noteEntry(), transitionEntry()]}
        submissionId="s1"
        onMutate={vi.fn()}
      />,
    )
    const results = await axe(container)
    expect(results).toHaveNoViolations()
  })

  it("has no axe violations when only the empty new-note composer is shown", async () => {
    const { container } = render(
      <ActivityTimeline activity={[]} submissionId="s1" onMutate={vi.fn()} />,
    )
    expect(screen.getByRole("textbox", { name: /adicionar nota/i })).toBeInTheDocument()
    const results = await axe(container)
    expect(results).toHaveNoViolations()
  })

  it("delete confirmation renders with role='alertdialog' and no axe violations", async () => {
    const user = userEvent.setup()
    const { container } = render(
      <ActivityTimeline activity={[noteEntry()]} submissionId="s1" onMutate={vi.fn()} />,
    )
    await user.click(screen.getByRole("button", { name: /^excluir$/i }))
    expect(screen.getByRole("alertdialog")).toBeInTheDocument()
    const results = await axe(container)
    expect(results).toHaveNoViolations()
  })

  it("edit mode reveals a textarea with aria-label='Editar nota' and no axe violations", async () => {
    const user = userEvent.setup()
    const { container } = render(
      <ActivityTimeline activity={[noteEntry()]} submissionId="s1" onMutate={vi.fn()} />,
    )
    await user.click(screen.getByRole("button", { name: /^editar$/i }))
    const editor = screen.getByRole("textbox", { name: /editar nota/i })
    expect(editor.tagName).toBe("TEXTAREA")
    const results = await axe(container)
    expect(results).toHaveNoViolations()
  })

  it("all Editar and Excluir buttons have accessible names matching the note count", () => {
    render(
      <ActivityTimeline
        activity={[
          noteEntry({ id: "n1", body: "Primeira nota" }),
          noteEntry({ id: "n2", body: "Segunda nota" }),
          noteEntry({ id: "n3", body: "Terceira nota" }),
        ]}
        submissionId="s1"
        onMutate={vi.fn()}
      />,
    )
    const editButtons = screen.getAllByRole("button", { name: /^editar$/i })
    const deleteButtons = screen.getAllByRole("button", { name: /^excluir$/i })
    expect(editButtons).toHaveLength(3)
    expect(deleteButtons).toHaveLength(3)
  })

  it("the new-note composer textarea has aria-label='Adicionar nota' and is focusable", () => {
    render(<ActivityTimeline activity={[]} submissionId="s1" onMutate={vi.fn()} />)
    const composer = screen.getByLabelText(/adicionar nota/i)
    expect(composer.tagName).toBe("TEXTAREA")
    expect(composer).not.toHaveAttribute("disabled")
  })
})
