// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { TravelerMatchWarning } from "../traveler-match-warning"

afterEach(() => cleanup())

const candidate = {
  id: "trav-1",
  full_name: "Maria Silva",
  email: "maria@x.com",
  phone: "11988881234",
  submission_count: 3,
  matched_by: "email" as const,
}

const draft = {
  full_name: "Maria Silva",
  email: "maria@x.com",
  phone: "11988881234",
}

describe("TravelerMatchWarning", () => {
  it("renders the dedup header with email match", () => {
    render(
      <TravelerMatchWarning
        candidate={candidate}
        draft={draft}
        onReuse={vi.fn()}
        onReuseAndSync={vi.fn()}
        onEdit={vi.fn()}
      />
    )
    expect(screen.getByText(/encontramos um traveler com este email/i)).toBeInTheDocument()
  })

  it("shows 'Sem diferenças' when all fields match", () => {
    render(
      <TravelerMatchWarning
        candidate={candidate}
        draft={draft}
        onReuse={vi.fn()}
        onReuseAndSync={vi.fn()}
        onEdit={vi.fn()}
      />
    )
    expect(screen.getByText(/sem diferenças/i)).toBeInTheDocument()
  })

  it("highlights diff row when name differs", () => {
    render(
      <TravelerMatchWarning
        candidate={candidate}
        draft={{ ...draft, full_name: "Maria S." }}
        onReuse={vi.fn()}
        onReuseAndSync={vi.fn()}
        onEdit={vi.fn()}
      />
    )
    expect(screen.getByText(/há diferenças acima/i)).toBeInTheDocument()
  })

  it("renders reuse + edit buttons (and sync only when diff exists)", () => {
    render(
      <TravelerMatchWarning
        candidate={candidate}
        draft={{ ...draft, full_name: "Maria S." }}
        onReuse={vi.fn()}
        onReuseAndSync={vi.fn()}
        onEdit={vi.fn()}
      />
    )
    expect(screen.getByRole("button", { name: /reutilizar \(manter/i })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /reutilizar e atualizar/i })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /editar dados/i })).toBeInTheDocument()
  })

  it("calls onReuse when reuse button clicked", async () => {
    const onReuse = vi.fn()
    render(
      <TravelerMatchWarning
        candidate={candidate}
        draft={draft}
        onReuse={onReuse}
        onReuseAndSync={vi.fn()}
        onEdit={vi.fn()}
      />
    )
    await userEvent.click(screen.getByRole("button", { name: /reutilizar \(manter/i }))
    expect(onReuse).toHaveBeenCalled()
  })

  it("calls onReuseAndSync when sync button clicked (visible on diff)", async () => {
    const onReuseAndSync = vi.fn()
    render(
      <TravelerMatchWarning
        candidate={candidate}
        draft={{ ...draft, full_name: "Maria S." }}
        onReuse={vi.fn()}
        onReuseAndSync={onReuseAndSync}
        onEdit={vi.fn()}
      />
    )
    await userEvent.click(screen.getByRole("button", { name: /reutilizar e atualizar/i }))
    expect(onReuseAndSync).toHaveBeenCalled()
  })

  it("calls onEdit when edit button clicked", async () => {
    const onEdit = vi.fn()
    render(
      <TravelerMatchWarning
        candidate={candidate}
        draft={draft}
        onReuse={vi.fn()}
        onReuseAndSync={vi.fn()}
        onEdit={onEdit}
      />
    )
    await userEvent.click(screen.getByRole("button", { name: /editar dados/i }))
    expect(onEdit).toHaveBeenCalled()
  })

  it("shows submission_count with pluralization (3)", () => {
    render(
      <TravelerMatchWarning
        candidate={candidate}
        draft={draft}
        onReuse={vi.fn()}
        onReuseAndSync={vi.fn()}
        onEdit={vi.fn()}
      />
    )
    expect(screen.getByText(/3 leads anteriores/i)).toBeInTheDocument()
  })

  it("shows submission_count singular when 1", () => {
    render(
      <TravelerMatchWarning
        candidate={{ ...candidate, submission_count: 1 }}
        draft={draft}
        onReuse={vi.fn()}
        onReuseAndSync={vi.fn()}
        onEdit={vi.fn()}
      />
    )
    expect(screen.getByText(/1 lead anterior/i)).toBeInTheDocument()
  })

  it("highlights email diff row when email differs", () => {
    render(
      <TravelerMatchWarning
        candidate={candidate}
        draft={{ ...draft, email: "OUTRO@x.com" }}
        onReuse={vi.fn()}
        onReuseAndSync={vi.fn()}
        onEdit={vi.fn()}
      />
    )
    expect(screen.getByText(/outro@x\.com/i)).toBeInTheDocument()
    expect(screen.getByText(/há diferenças acima/i)).toBeInTheDocument()
  })

  it("highlights phone diff row when phone differs", () => {
    render(
      <TravelerMatchWarning
        candidate={candidate}
        draft={{ ...draft, phone: "11999990000" }}
        onReuse={vi.fn()}
        onReuseAndSync={vi.fn()}
        onEdit={vi.fn()}
      />
    )
    expect(screen.getByText(/11999990000/)).toBeInTheDocument()
    expect(screen.getByText(/há diferenças acima/i)).toBeInTheDocument()
  })

  it("hides 'Reutilizar e atualizar' button when no diff (only 'Reutilizar' shown)", () => {
    render(
      <TravelerMatchWarning
        candidate={candidate}
        draft={draft}
        onReuse={vi.fn()}
        onReuseAndSync={vi.fn()}
        onEdit={vi.fn()}
      />
    )
    expect(screen.queryByRole("button", { name: /reutilizar e atualizar/i })).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: /reutilizar \(manter/i })).toBeInTheDocument()
  })

  it("shows 'Reutilizar e atualizar' button when there is a diff", () => {
    render(
      <TravelerMatchWarning
        candidate={candidate}
        draft={{ ...draft, full_name: "Maria S." }}
        onReuse={vi.fn()}
        onReuseAndSync={vi.fn()}
        onEdit={vi.fn()}
      />
    )
    expect(screen.getByRole("button", { name: /reutilizar e atualizar/i })).toBeInTheDocument()
  })

  it("renders phone match header when only phone matches", () => {
    render(
      <TravelerMatchWarning
        candidate={candidate}
        draft={{ full_name: "Maria", email: "other@x.com", phone: "11988881234" }}
        onReuse={vi.fn()}
        onReuseAndSync={vi.fn()}
        onEdit={vi.fn()}
      />
    )
    expect(screen.getByText(/encontramos um traveler com este telefone/i)).toBeInTheDocument()
  })
})
