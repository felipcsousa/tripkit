// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"

const { useIsMobileMock } = vi.hoisted(() => ({
  useIsMobileMock: vi.fn(),
}))

vi.mock("@/hooks/use-is-mobile", () => ({
  useIsMobile: () => useIsMobileMock(),
}))

vi.mock("@/domains/messaging/actions", () => ({
  createTemplateAction: vi.fn(),
  updateTemplateAction: vi.fn(),
}))

vi.mock("@/lib/feedback", () => ({
  showQuickSuccess: vi.fn(),
  showError: vi.fn(),
}))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}))

import { MessageTemplateEditor } from "../message-template-editor"

beforeEach(() => {
  useIsMobileMock.mockReturnValue(false)
})

afterEach(() => cleanup())

describe("MessageTemplateEditor — accessibility", () => {
  it("associates every field label with its input via htmlFor/id", () => {
    render(
      <MessageTemplateEditor
        open
        onOpenChange={() => {}}
        mode="create"
      />,
    )
    const nameInput = screen.getByLabelText(/nome do template/i)
    expect(nameInput.tagName).toBe("INPUT")

    const categoryInput = screen.getByLabelText(/categoria/i)
    expect(categoryInput.tagName).toBe("INPUT")

    const bodyTextarea = screen.getByLabelText(/mensagem/i)
    expect(bodyTextarea.tagName).toBe("TEXTAREA")
  })

  it("variable insertion buttons expose an accessible name", () => {
    render(
      <MessageTemplateEditor
        open
        onOpenChange={() => {}}
        mode="create"
      />,
    )
    const nomeBtn = screen.getByRole("button", { name: /inserir variável nome/i })
    expect(nomeBtn).toHaveAttribute("type", "button")
  })

  it("preview region is labelled for screen readers", () => {
    render(
      <MessageTemplateEditor
        open
        onOpenChange={() => {}}
        mode="create"
      />,
    )
    const preview = screen.getByTestId("template-preview")
    const labelledById = preview.getAttribute("aria-labelledby")
    expect(labelledById).toBeTruthy()
    expect(document.getElementById(labelledById!)).not.toBeNull()
  })

  it("save button is a submit button inside a form", () => {
    render(
      <MessageTemplateEditor
        open
        onOpenChange={() => {}}
        mode="create"
      />,
    )
    const saveBtn = screen.getByRole("button", { name: /salvar template/i })
    expect(saveBtn).toHaveAttribute("type", "submit")
  })
})
