// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup, fireEvent } from "@testing-library/react"
import { ManualLeadFixedFields } from "../manual-lead-fixed-fields"
import type { ManualLeadFormState } from "../use-manual-lead-form"

afterEach(() => cleanup())

const baseState: ManualLeadFormState = {
  fullName: "Maria",
  email: "maria@x.com",
  phone: "(11) 99999-9999",
  notes: "sem glúten",
  custom: {},
}

describe("<ManualLeadFixedFields />", () => {
  it("renders the labelled fields with their controlled values", () => {
    render(<ManualLeadFixedFields state={baseState} onChange={() => {}} />)
    expect(screen.getByLabelText<HTMLInputElement>("Nome completo").value).toBe("Maria")
    expect(screen.getByLabelText<HTMLInputElement>("Email").value).toBe("maria@x.com")
    expect(screen.getByLabelText<HTMLInputElement>("Telefone / WhatsApp").value).toBe("(11) 99999-9999")
    expect(screen.getByLabelText<HTMLTextAreaElement>("Observação").value).toBe("sem glúten")
  })

  it("renders text fields through the shared Input primitive and the note through Textarea", () => {
    render(<ManualLeadFixedFields state={baseState} onChange={() => {}} />)
    expect(screen.getByLabelText("Nome completo")).toHaveAttribute("data-slot", "input")
    expect(screen.getByLabelText("Email")).toHaveAttribute("data-slot", "input")
    expect(screen.getByLabelText("Telefone / WhatsApp")).toHaveAttribute("data-slot", "input")
    expect(screen.getByLabelText("Observação")).toHaveAttribute("data-slot", "textarea")
  })

  it("propagates edits through onChange", () => {
    const onChange = vi.fn()
    render(<ManualLeadFixedFields state={baseState} onChange={onChange} />)
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "novo@x.com" } })
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ email: "novo@x.com" }))
  })

  it("keeps the input type attributes for each fixed field", () => {
    render(<ManualLeadFixedFields state={baseState} onChange={() => {}} />)
    expect(screen.getByLabelText("Nome completo")).toHaveAttribute("type", "text")
    expect(screen.getByLabelText("Email")).toHaveAttribute("type", "email")
    expect(screen.getByLabelText("Telefone / WhatsApp")).toHaveAttribute("type", "tel")
  })

  it("applies the min-h-11 md:min-h-9 mobile/desktop touch-target pattern to single-line input fields", () => {
    // AGENTS.md "Mobile UX": single-line interactive inputs need a
    // 44x44 touch target on mobile (`min-h-11`) and a denser 36px
    // target on desktop (`md:min-h-9`). The multi-line Textarea is
    // intentionally excluded — `rows={3}` already gives it ~72px of
    // intrinsic height, which exceeds the 44px mobile target. Adding
    // `min-h-11` on top would clip the textarea's natural height.
    render(<ManualLeadFixedFields state={baseState} onChange={() => {}} />)
    for (const label of ["Nome completo", "Email", "Telefone / WhatsApp"]) {
      const el = screen.getByLabelText(label)
      const cn = el.className
      expect(cn).toMatch(/\bmin-h-11\b/)
      expect(cn).toMatch(/\bmd:min-h-9\b/)
    }
    // Textarea intentionally omits the touch-target override —
    // its `rows={3}` already establishes a 72px+ intrinsic height.
    const textarea = screen.getByLabelText("Observação")
    expect(textarea.className).not.toMatch(/\bmin-h-11\b/)
    expect(textarea.className).not.toMatch(/\bmd:min-h-9\b/)
  })
})
