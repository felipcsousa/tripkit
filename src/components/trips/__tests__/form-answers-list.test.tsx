// @vitest-environment jsdom
import { render, screen, cleanup } from "@testing-library/react"
import { describe, it, expect, afterEach } from "vitest"

afterEach(() => cleanup())

import { FormAnswersList } from "../form-answers-list"

describe("FormAnswersList", () => {
  it("renders nothing (empty state) when there are no answers", () => {
    render(<FormAnswersList answers={{}} fields={[]} />)
    expect(screen.getByText(/nenhuma resposta/i)).toBeInTheDocument()
  })

  it("renders each answer with its field label and value", () => {
    render(
      <FormAnswersList
        answers={{ f1: "valor livre" }}
        fields={[{ id: "f1", label: "Restrição alimentar", type: "short_text" }]}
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
      />
    )
    expect(screen.getByText("Indicação")).toBeInTheDocument()
    expect(screen.queryByText("opt2")).not.toBeInTheDocument()
  })
})