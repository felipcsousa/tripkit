// @vitest-environment jsdom
import { render, screen, cleanup, within } from "@testing-library/react"
import { describe, it, expect, afterEach, vi, beforeEach } from "vitest"
import userEvent from "@testing-library/user-event"

const { mockCreate, mockUpdate, mockDelete, mockShowSuccess, mockShowError } = vi.hoisted(() => ({
  mockCreate: vi.fn(),
  mockUpdate: vi.fn(),
  mockDelete: vi.fn(),
  mockShowSuccess: vi.fn(),
  mockShowError: vi.fn(),
}))

vi.mock("@/domains/leads/actions", () => ({
  createLeadNoteAction: mockCreate,
  updateLeadNoteAction: mockUpdate,
  deleteLeadNoteAction: mockDelete,
}))

vi.mock("@/lib/feedback", () => ({
  showSuccess: mockShowSuccess,
  showError: mockShowError,
  showQuickSuccess: mockShowSuccess,
}))

beforeEach(() => {
  mockCreate.mockResolvedValue({ ok: true, data: undefined })
  mockUpdate.mockResolvedValue({ ok: true, data: undefined })
  mockDelete.mockResolvedValue({ ok: true, data: undefined })
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

import { ActivityTimeline } from "../activity-timeline"
import { formatRelativeTime } from "@/lib/format"

const note = (
  over: Partial<{ id: string; body: string; authorName: string | null; createdAt: string }> = {},
) => ({
  id: "n1",
  body: "Cliente perguntou sobre café da manhã.",
  authorName: "Felipe",
  createdAt: new Date(Date.now() - 60_000).toISOString(),
  ...over,
})

const transition = (
  over: Partial<{
    id: string
    fromStatus: "new" | "contacted" | null
    toStatus: "new" | "contacted"
    changedAt: string
    metadata: Record<string, unknown> | null
  }> = {},
) => ({
  id: "h1",
  fromStatus: "new" as const,
  toStatus: "contacted" as const,
  changedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
  changedByName: null,
  metadata: { contact_method: "whatsapp" } as Record<string, unknown>,
  ...over,
})

const noteEntry = (over: Partial<{ id: string; body: string; authorName: string | null; createdAt: string }> = {}) => ({
  kind: "note" as const,
  ...note(over),
})

const transitionEntry = (
  over: Partial<{
    id: string
    fromStatus: "new" | "contacted" | null
    toStatus: "new" | "contacted"
    changedAt: string
    metadata: Record<string, unknown> | null
  }> = {},
) => ({
  kind: "transition" as const,
  ...transition(over),
})

describe("ActivityTimeline", () => {
  it("renders the section title 'Atividade' with a count", () => {
    render(
      <ActivityTimeline
        activity={[noteEntry(), transitionEntry()]}
        submissionId="s1"
        onMutate={vi.fn()}
      />,
    )
    expect(
      screen.getByRole("heading", { level: 3, name: /atividade/i }),
    ).toBeInTheDocument()
    expect(screen.getByText("2")).toBeInTheDocument()
  })

  it("renders nothing in the body when activity is empty (header still shows)", () => {
    const { container } = render(
      <ActivityTimeline activity={[]} submissionId="s1" onMutate={vi.fn()} />,
    )
    expect(container.querySelector("ol")).not.toBeInTheDocument()
    expect(container.querySelector("h3")).toBeInTheDocument()
  })

  it("renders a note entry: body + author + relative time", () => {
    const entry = noteEntry({ body: "Hello world", authorName: "Felipe" })
    render(<ActivityTimeline activity={[entry]} submissionId="s1" onMutate={vi.fn()} />)
    expect(screen.getByText("Hello world")).toBeInTheDocument()
    expect(screen.getByText("Felipe")).toBeInTheDocument()
    expect(screen.getByText(formatRelativeTime(entry.createdAt))).toBeInTheDocument()
  })

  it("renders a note with null authorName as '—'", () => {
    render(
      <ActivityTimeline
        activity={[noteEntry({ authorName: null })]}
        submissionId="s1"
        onMutate={vi.fn()}
      />,
    )
    expect(screen.getByText("—")).toBeInTheDocument()
  })

  it("renders a transition entry: from → to label + colored dot + chips", () => {
    render(
      <ActivityTimeline
        activity={[
          transitionEntry({
            fromStatus: "new",
            toStatus: "contacted",
            metadata: { contact_method: "whatsapp" },
          }),
        ]}
        submissionId="s1"
        onMutate={vi.fn()}
      />,
    )
    expect(
      screen.getByText((_content, element) => {
        return (
          element?.tagName === "P" && /novo.*contactado/i.test(element.textContent ?? "")
        )
      }),
    ).toBeInTheDocument()
    expect(screen.getByText("WhatsApp")).toBeInTheDocument()
  })

  it("renders mixed entries and keeps the DESC order from props", () => {
    const older = noteEntry({
      id: "n-old",
      body: "Older note",
      createdAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
    })
    const newer = transitionEntry({
      id: "h-new",
      fromStatus: "new",
      toStatus: "contacted",
      changedAt: new Date(Date.now() - 60_000).toISOString(),
    })
    render(<ActivityTimeline activity={[newer, older]} submissionId="s1" onMutate={vi.fn()} />)
    const items = screen.getAllByRole("listitem")
    expect(items).toHaveLength(2)
    expect(within(items[0]).getByText("Contactado")).toBeInTheDocument()
    expect(within(items[1]).getByText("Older note")).toBeInTheDocument()
  })

  it("new-note composer: textarea has aria-label='Adicionar nota'", () => {
    render(<ActivityTimeline activity={[]} submissionId="s1" onMutate={vi.fn()} />)
    expect(screen.getByRole("textbox", { name: /adicionar nota/i })).toBeInTheDocument()
  })

  it("save new note: type + click 'Salvar nota' calls createLeadNoteAction + onMutate", async () => {
    const user = userEvent.setup()
    const onMutate = vi.fn()
    render(<ActivityTimeline activity={[]} submissionId="s1" onMutate={onMutate} />)
    await user.type(screen.getByRole("textbox", { name: /adicionar nota/i }), "Nova nota")
    await user.click(screen.getByRole("button", { name: /salvar nota/i }))
    expect(mockCreate).toHaveBeenCalledWith({ submissionId: "s1", body: "Nova nota" })
    expect(onMutate).toHaveBeenCalled()
    expect(mockShowSuccess).toHaveBeenCalled()
  })

  it("save new note: empty body does not call the action", async () => {
    const user = userEvent.setup()
    render(<ActivityTimeline activity={[]} submissionId="s1" onMutate={vi.fn()} />)
    await user.click(screen.getByRole("button", { name: /salvar nota/i }))
    expect(mockCreate).not.toHaveBeenCalled()
  })

  it("edit note: click 'Editar' turns body into a textarea seeded with current body", async () => {
    const user = userEvent.setup()
    render(
      <ActivityTimeline
        activity={[noteEntry({ id: "n1", body: "Original" })]}
        submissionId="s1"
        onMutate={vi.fn()}
      />,
    )
    await user.click(screen.getByRole("button", { name: /^editar$/i }))
    const editor = await screen.findByDisplayValue("Original")
    expect(editor.tagName).toBe("TEXTAREA")
  })

  it("edit note: save calls updateLeadNoteAction + onMutate", async () => {
    const user = userEvent.setup()
    const onMutate = vi.fn()
    render(
      <ActivityTimeline
        activity={[noteEntry({ id: "n1", body: "Original" })]}
        submissionId="s1"
        onMutate={onMutate}
      />,
    )
    await user.click(screen.getByRole("button", { name: /^editar$/i }))
    const editor = await screen.findByDisplayValue("Original")
    await user.clear(editor)
    await user.type(editor, "Updated body")
    await user.click(screen.getByRole("button", { name: /^salvar$/i }))
    expect(mockUpdate).toHaveBeenCalledWith({ noteId: "n1", body: "Updated body" })
    expect(onMutate).toHaveBeenCalled()
  })

  it("edit note: 'Cancelar' reverts without calling the action", async () => {
    const user = userEvent.setup()
    render(
      <ActivityTimeline
        activity={[noteEntry({ id: "n1", body: "Original" })]}
        submissionId="s1"
        onMutate={vi.fn()}
      />,
    )
    await user.click(screen.getByRole("button", { name: /^editar$/i }))
    await user.click(screen.getByRole("button", { name: /^cancelar$/i }))
    expect(mockUpdate).not.toHaveBeenCalled()
    expect(screen.queryByDisplayValue("Original")).not.toBeInTheDocument()
  })

  it("Escape in note edit does not bubble to a parent Escape handler (BUG-004)", async () => {
    const user = userEvent.setup()
    const parentEscape = vi.fn()
    render(
      <div onKeyDown={(e) => { if (e.key === "Escape") parentEscape() }}>
        <ActivityTimeline
          activity={[noteEntry({ id: "n1", body: "Original" })]}
          submissionId="s1"
          onMutate={vi.fn()}
        />
      </div>,
    )
    await user.click(screen.getByRole("button", { name: /^editar$/i }))
    const editor = await screen.findByDisplayValue("Original")
    await user.click(editor)
    await user.keyboard("{Escape}")
    expect(mockUpdate).not.toHaveBeenCalled()
    expect(screen.queryByDisplayValue("Original")).not.toBeInTheDocument()
    expect(parentEscape).not.toHaveBeenCalled()
  })

  it("delete note: click 'Excluir' shows inline confirmation with role='alertdialog'", async () => {
    const user = userEvent.setup()
    render(<ActivityTimeline activity={[noteEntry()]} submissionId="s1" onMutate={vi.fn()} />)
    await user.click(screen.getByRole("button", { name: /^excluir$/i }))
    expect(await screen.findByRole("alertdialog")).toBeInTheDocument()
    expect(screen.getByText(/tem certeza/i)).toBeInTheDocument()
  })

  it("delete note: confirm calls deleteLeadNoteAction + onMutate", async () => {
    const user = userEvent.setup()
    const onMutate = vi.fn()
    render(
      <ActivityTimeline
        activity={[noteEntry({ id: "n1" })]}
        submissionId="s1"
        onMutate={onMutate}
      />,
    )
    await user.click(screen.getByRole("button", { name: /^excluir$/i }))
    const dialog = await screen.findByRole("alertdialog")
    await user.click(within(dialog).getByRole("button", { name: /^excluir$/i }))
    expect(mockDelete).toHaveBeenCalledWith({ noteId: "n1" })
    expect(onMutate).toHaveBeenCalled()
  })

  it("delete note: cancel aborts", async () => {
    const user = userEvent.setup()
    render(<ActivityTimeline activity={[noteEntry()]} submissionId="s1" onMutate={vi.fn()} />)
    await user.click(screen.getByRole("button", { name: /^excluir$/i }))
    const dialog = await screen.findByRole("alertdialog")
    await user.click(within(dialog).getByRole("button", { name: /^cancelar$/i }))
    expect(mockDelete).not.toHaveBeenCalled()
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
  })

  it("action error shows error toast and does not call onMutate", async () => {
    mockCreate.mockResolvedValueOnce({ ok: false, error: "fail" })
    const user = userEvent.setup()
    const onMutate = vi.fn()
    render(<ActivityTimeline activity={[]} submissionId="s1" onMutate={onMutate} />)
    await user.type(screen.getByRole("textbox", { name: /adicionar nota/i }), "Nova nota")
    await user.click(screen.getByRole("button", { name: /salvar nota/i }))
    expect(mockShowError).toHaveBeenCalled()
    expect(onMutate).not.toHaveBeenCalled()
  })

  // G3: section heading is a Manrope group label, not a tracked uppercase
  // eyebrow (docs/design.md §6 Don't).
  it("renders the 'Atividade' heading as a Manrope group label (no tracked uppercase eyebrow)", () => {
    render(
      <ActivityTimeline
        activity={[noteEntry(), transitionEntry()]}
        submissionId="s1"
        onMutate={vi.fn()}
      />,
    )
    const heading = screen.getByRole("heading", { level: 3, name: /atividade/i })
    const cn = heading.className
    expect(cn).toContain("text-sm")
    expect(cn).toContain("font-medium")
    expect(cn).toContain("text-muted-foreground")
    expect(cn).not.toContain("uppercase")
    expect(cn).not.toContain("tracking-[0.2em]")
  })
})
