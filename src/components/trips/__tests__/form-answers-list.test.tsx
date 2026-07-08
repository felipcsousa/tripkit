// @vitest-environment jsdom
import { render, screen, cleanup } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { useState } from "react"
import {
  describe,
  it,
  expect,
  afterEach,
  beforeEach,
  vi,
} from "vitest"

const { mockUpdateCustomFields, mockShowSuccess, mockShowError } = vi.hoisted(() => ({
  mockUpdateCustomFields: vi.fn(),
  mockShowSuccess: vi.fn(),
  mockShowError: vi.fn(),
}))

vi.mock("@/domains/leads/actions", () => ({
  updateLeadCustomFieldsAction: mockUpdateCustomFields,
}))

vi.mock("@/lib/feedback", () => ({
  showSuccess: mockShowSuccess,
  showError: mockShowError,
  showQuickSuccess: mockShowSuccess,
}))

afterEach(() => cleanup())

beforeEach(() => {
  mockUpdateCustomFields.mockReset()
  mockUpdateCustomFields.mockResolvedValue({ ok: true, data: undefined })
  mockShowSuccess.mockClear()
  mockShowError.mockClear()
})

import { FormAnswersList } from "../form-answers-list"

/**
 * Wraps FormAnswersList in a stateful parent that simulates the production
 * refetch path: when `onMutate` fires, the parent applies the values that
 * the action was just called with. This replaces the old in-component
 * optimistic overlay (removed because the parent always refetches).
 */
function StatefulList({
  initialAnswers,
  fields,
  onMutate,
}: {
  initialAnswers: Record<string, unknown>
  fields: Array<{ id: string; label: string; type: string; options?: Array<{ value: string; label: string }> | null }>
  onMutate?: () => void
}) {
  const [answers, setAnswers] = useState<Record<string, unknown>>(initialAnswers)
  return (
    <FormAnswersList
      answers={answers}
      fields={fields}
      submissionId="s1"
      onMutate={() => {
        onMutate?.()
        const lastCall = mockUpdateCustomFields.mock.calls[mockUpdateCustomFields.mock.calls.length - 1]
        const values = lastCall?.[0]?.values
        if (values && typeof values === "object") {
          setAnswers(values as Record<string, unknown>)
        }
      }}
    />
  )
}

describe("FormAnswersList", () => {
  it("renders nothing (empty state) when there are no answers", () => {
    render(<FormAnswersList answers={{}} fields={[]} submissionId="s1" onMutate={vi.fn()} />)
    expect(screen.getByText(/nenhuma resposta/i)).toBeInTheDocument()
  })

  it("renders each answer with its field label and value", () => {
    render(
      <FormAnswersList
        answers={{ f1: "valor livre" }}
        fields={[{ id: "f1", label: "Restrição alimentar", type: "short_text" }]}
        submissionId="s1"
        onMutate={vi.fn()}
      />
    )
    expect(screen.getByText("Restrição alimentar")).toBeInTheDocument()
    expect(screen.getByText("valor livre")).toBeInTheDocument()
  })

  it("filters out fields with empty labels instead of leaking 'Sem rótulo'", () => {
    // DESIGN.md voice: never show implementation language. A field without
    // a label shouldn't render its answer — the operator sees only data
    // that has a clear semantic key. The form-builder must enforce labels
    // before reaching this surface.
    render(
      <FormAnswersList
        answers={{ f1: "algum valor" }}
        fields={[{ id: "f1", label: "", type: "short_text" }]}
        submissionId="s1"
        onMutate={vi.fn()}
      />
    )
    expect(screen.queryByText("Sem rótulo")).not.toBeInTheDocument()
    expect(screen.queryByText("algum valor")).not.toBeInTheDocument()
  })

  it("filters out fields with whitespace-only labels", () => {
    render(
      <FormAnswersList
        answers={{ f1: "algum valor" }}
        fields={[{ id: "f1", label: "   ", type: "short_text" }]}
        submissionId="s1"
        onMutate={vi.fn()}
      />
    )
    expect(screen.queryByText("algum valor")).not.toBeInTheDocument()
  })

  it("keeps fields with real labels and hides only the unlabeled ones", () => {
    render(
      <FormAnswersList
        answers={{ f1: "vegano", f2: "sem rótulo aqui" }}
        fields={[
          { id: "f1", label: "Restrição alimentar", type: "short_text" },
          { id: "f2", label: "", type: "short_text" },
        ]}
        submissionId="s1"
        onMutate={vi.fn()}
      />
    )
    expect(screen.getByText("Restrição alimentar")).toBeInTheDocument()
    expect(screen.getByText("vegano")).toBeInTheDocument()
    expect(screen.queryByText("sem rótulo aqui")).not.toBeInTheDocument()
  })

  it("shows '—' for null, undefined, or empty values", () => {
    render(
      <FormAnswersList
        answers={{ f1: null, f2: undefined, f3: "" }}
        fields={[
          { id: "f1", label: "A", type: "short_text" },
          { id: "f2", label: "B", type: "short_text" },
          { id: "f3", label: "C", type: "short_text" },
        ]}
        submissionId="s1"
        onMutate={vi.fn()}
      />
    )
    const dashes = screen.getAllByText("—")
    expect(dashes).toHaveLength(3)
  })

  it("resolves single_choice value to its option label", () => {
    render(
      <FormAnswersList
        answers={{ f1: "opt2" }}
        fields={[{
          id: "f1",
          label: "Como ficou sabendo?",
          type: "single_choice",
          options: [{ value: "opt1", label: "Instagram" }, { value: "opt2", label: "Indicação" }],
        }]}
        submissionId="s1"
        onMutate={vi.fn()}
      />
    )
    expect(screen.getByText("Indicação")).toBeInTheDocument()
    expect(screen.queryByText("opt2")).not.toBeInTheDocument()
  })

  it("resolves multi_choice values to a comma-separated list of option labels", () => {
    render(
      <FormAnswersList
        answers={{ f1: ["opt1", "opt3"] }}
        fields={[{
          id: "f1",
          label: "Interesses",
          type: "multi_choice",
          options: [
            { value: "opt1", label: "Praia" },
            { value: "opt2", label: "Montanha" },
            { value: "opt3", label: "Cidade" },
          ],
        }]}
        submissionId="s1"
        onMutate={vi.fn()}
      />,
    )
    expect(screen.getByText("Praia, Cidade")).toBeInTheDocument()
  })

  describe("inline edit", () => {
    it("edit trigger button has aria-label and is keyboard-focusable", async () => {
      const user = userEvent.setup()
      render(
        <FormAnswersList
          answers={{ f1: "vegano" }}
          fields={[{ id: "f1", label: "Restrição alimentar", type: "short_text" }]}
          submissionId="s1"
          onMutate={vi.fn()}
        />
      )
      const button = screen.getByRole("button", { name: /editar restrição alimentar/i })
      expect(button).toHaveAttribute("aria-label", "Editar Restrição alimentar")
      expect(button).toHaveAttribute("type", "button")
      button.focus()
      expect(button).toHaveFocus()
      await user.keyboard("{Enter}")
      expect(screen.getByRole("textbox", { name: /restrição alimentar/i })).toBeInTheDocument()
    })

    it("click on a short_text value reveals an input seeded with the raw value", async () => {
      const user = userEvent.setup()
      render(
        <FormAnswersList
          answers={{ f1: "vegano" }}
          fields={[{ id: "f1", label: "Restrição alimentar", type: "short_text" }]}
          submissionId="s1"
          onMutate={vi.fn()}
        />
      )
      await user.click(screen.getByText("vegano"))
      const input = screen.getByRole("textbox", { name: /restrição alimentar/i }) as HTMLInputElement
      expect(input).toHaveValue("vegano")
      // Display text no longer rendered as the dd value
      expect(screen.queryByText("vegano")).not.toBeInTheDocument()
    })

    it("click on a single_choice value reveals a select with options", async () => {
      const user = userEvent.setup()
      render(
        <FormAnswersList
          answers={{ f1: "opt2" }}
          fields={[{
            id: "f1",
            label: "Como ficou sabendo?",
            type: "single_choice",
            options: [{ value: "opt1", label: "Instagram" }, { value: "opt2", label: "Indicação" }],
          }]}
          submissionId="s1"
          onMutate={vi.fn()}
        />
      )
      await user.click(screen.getByText("Indicação"))
      const select = screen.getByRole("combobox", { name: /como ficou sabendo/i }) as HTMLSelectElement
      expect(select).toBeInTheDocument()
      expect(select.value).toBe("opt2")
    })

    it("click on a multi_choice value reveals a checkbox group seeded with the current selection", async () => {
      const user = userEvent.setup()
      render(
        <FormAnswersList
          answers={{ f1: ["opt1"] }}
          fields={[{
            id: "f1",
            label: "Interesses",
            type: "multi_choice",
            options: [
              { value: "opt1", label: "Praia" },
              { value: "opt2", label: "Montanha" },
              { value: "opt3", label: "Cidade" },
            ],
          }]}
          submissionId="s1"
          onMutate={vi.fn()}
        />
      )
      await user.click(screen.getByText("Praia"))
      const praia = screen.getByRole("checkbox", { name: /praia/i }) as HTMLInputElement
      const montanha = screen.getByRole("checkbox", { name: /montanha/i }) as HTMLInputElement
      expect(praia.checked).toBe(true)
      expect(montanha.checked).toBe(false)
      await user.click(montanha)
      expect(montanha.checked).toBe(true)
    })

    it("multi_choice save calls the action with the selected values as an array", async () => {
      const user = userEvent.setup()
      render(
        <FormAnswersList
          answers={{ f1: ["opt1"] }}
          fields={[{
            id: "f1",
            label: "Interesses",
            type: "multi_choice",
            options: [
              { value: "opt1", label: "Praia" },
              { value: "opt2", label: "Montanha" },
            ],
          }]}
          submissionId="s1"
          onMutate={vi.fn()}
        />
      )
      await user.click(screen.getByText("Praia"))
      await user.click(screen.getByRole("checkbox", { name: /montanha/i }))
      await user.click(screen.getByRole("button", { name: /salvar/i }))
      expect(mockUpdateCustomFields).toHaveBeenCalledWith({
        submissionId: "s1",
        values: { f1: ["opt1", "opt2"] },
      })
    })

    it("Enter key on a text input saves via updateLeadCustomFieldsAction + onMutate", async () => {
      const user = userEvent.setup()
      const onMutate = vi.fn()
      render(
        <StatefulList
          initialAnswers={{ f1: "old" }}
          fields={[{ id: "f1", label: "Restrição alimentar", type: "short_text" }]}
          onMutate={onMutate}
        />,
      )
      await user.click(screen.getByText("old"))
      const input = screen.getByRole("textbox", { name: /restrição alimentar/i })
      await user.clear(input)
      await user.type(input, "new")
      await user.keyboard("{Enter}")
      expect(mockUpdateCustomFields).toHaveBeenCalledWith({
        submissionId: "s1",
        values: { f1: "new" },
      })
      expect(onMutate).toHaveBeenCalled()
      expect(mockShowSuccess).toHaveBeenCalled()
      expect(screen.queryByRole("textbox")).not.toBeInTheDocument()
      expect(screen.getByText("new")).toBeInTheDocument()
    })

    it("Escape key cancels without calling the action", async () => {
      const user = userEvent.setup()
      render(
        <FormAnswersList
          answers={{ f1: "old" }}
          fields={[{ id: "f1", label: "Restrição alimentar", type: "short_text" }]}
          submissionId="s1"
          onMutate={vi.fn()}
        />
      )
      await user.click(screen.getByText("old"))
      await user.keyboard("{Escape}")
      expect(mockUpdateCustomFields).not.toHaveBeenCalled()
      expect(screen.queryByRole("textbox")).not.toBeInTheDocument()
    })

    it("Escape in inline edit does not bubble to a parent Escape handler (BUG-004)", async () => {
      const user = userEvent.setup()
      const parentEscape = vi.fn()
      render(
        <div onKeyDown={(e) => { if (e.key === "Escape") parentEscape() }}>
          <FormAnswersList
            answers={{ f1: "old" }}
            fields={[{ id: "f1", label: "Restrição alimentar", type: "short_text" }]}
            submissionId="s1"
            onMutate={vi.fn()}
          />
        </div>,
      )
      await user.click(screen.getByText("old"))
      await user.keyboard("{Escape}")
      expect(mockUpdateCustomFields).not.toHaveBeenCalled()
      expect(screen.queryByRole("textbox")).not.toBeInTheDocument()
      expect(parentEscape).not.toHaveBeenCalled()
    })

    it("save merges with other unchanged fields", async () => {
      const user = userEvent.setup()
      render(
        <FormAnswersList
          answers={{ f1: "old1", f2: "keep" }}
          fields={[
            { id: "f1", label: "Campo 1", type: "short_text" },
            { id: "f2", label: "Campo 2", type: "short_text" },
          ]}
          submissionId="s1"
          onMutate={vi.fn()}
        />
      )
      await user.click(screen.getByText("old1"))
      const input = screen.getByRole("textbox", { name: /campo 1/i })
      await user.clear(input)
      await user.type(input, "new1")
      await user.keyboard("{Enter}")
      expect(mockUpdateCustomFields).toHaveBeenCalledWith({
        submissionId: "s1",
        values: { f1: "new1", f2: "keep" },
      })
    })

    it("number field saves as a number, not a string", async () => {
      const user = userEvent.setup()
      render(
        <FormAnswersList
          answers={{ f1: 7 }}
          fields={[{ id: "f1", label: "Viajantes", type: "number" }]}
          submissionId="s1"
          onMutate={vi.fn()}
        />
      )
      await user.click(screen.getByText("7"))
      const input = screen.getByRole("spinbutton", { name: /viajantes/i })
      await user.clear(input)
      await user.type(input, "42")
      await user.keyboard("{Enter}")
      expect(mockUpdateCustomFields).toHaveBeenCalledWith({
        submissionId: "s1",
        values: { f1: 42 },
      })
    })

    it("number field with empty input saves null instead of 0", async () => {
      const user = userEvent.setup()
      render(
        <FormAnswersList
          answers={{ f1: 7 }}
          fields={[{ id: "f1", label: "Viajantes", type: "number" }]}
          submissionId="s1"
          onMutate={vi.fn()}
        />
      )
      await user.click(screen.getByText("7"))
      const input = screen.getByRole("spinbutton", { name: /viajantes/i })
      await user.clear(input)
      await user.keyboard("{Enter}")
      expect(mockUpdateCustomFields).toHaveBeenCalledWith({
        submissionId: "s1",
        values: { f1: null },
      })
    })

    it("save failure shows error toast and stays in edit mode", async () => {
      mockUpdateCustomFields.mockResolvedValueOnce({ ok: false, error: "fail" })
      const user = userEvent.setup()
      const onMutate = vi.fn()
      render(
        <FormAnswersList
          answers={{ f1: "old" }}
          fields={[{ id: "f1", label: "Restrição alimentar", type: "short_text" }]}
          submissionId="s1"
          onMutate={onMutate}
        />
      )
      await user.click(screen.getByText("old"))
      const input = screen.getByRole("textbox", { name: /restrição alimentar/i })
      await user.clear(input)
      await user.type(input, "new")
      await user.keyboard("{Enter}")
      expect(mockShowError).toHaveBeenCalledWith("fail")
      expect(onMutate).not.toHaveBeenCalled()
      expect(screen.getByRole("textbox", { name: /restrição alimentar/i })).toBeInTheDocument()
    })

    it("long_text field renders a textarea with a Save button", async () => {
      const user = userEvent.setup()
      render(
        <FormAnswersList
          answers={{ f1: "linha 1" }}
          fields={[{ id: "f1", label: "Observações", type: "long_text" }]}
          submissionId="s1"
          onMutate={vi.fn()}
        />
      )
      await user.click(screen.getByText("linha 1"))
      expect(screen.getByRole("textbox", { name: /observações/i })).toBeInTheDocument()
      const saveButton = screen.getByRole("button", { name: /salvar/i })
      expect(saveButton).toBeInTheDocument()
      await user.click(saveButton)
      expect(mockUpdateCustomFields).toHaveBeenCalled()
    })

    it("only one field editable at a time", async () => {
      const user = userEvent.setup()
      render(
        <FormAnswersList
          answers={{ f1: "v1", f2: "v2" }}
          fields={[
            { id: "f1", label: "Campo 1", type: "short_text" },
            { id: "f2", label: "Campo 2", type: "short_text" },
          ]}
          submissionId="s1"
          onMutate={vi.fn()}
        />
      )
      await user.click(screen.getByText("v1"))
      expect(screen.getAllByRole("textbox")).toHaveLength(1)
      await user.click(screen.getByText("v2"))
      expect(screen.getAllByRole("textbox")).toHaveLength(1)
      expect(screen.getByRole("textbox", { name: /campo 2/i })).toBeInTheDocument()
    })
  })
})
