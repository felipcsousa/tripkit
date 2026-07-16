// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"

import { ReceivablesEmpty } from "../receivables-empty"

afterEach(cleanup)

describe("<ReceivablesEmpty />", () => {
  it("renders the existing no-work copy unchanged", () => {
    render(<ReceivablesEmpty kind="no-work" />)
    expect(screen.getByText("Nada a cobrar no momento.")).toBeInTheDocument()
    expect(
      screen.getByText(
        /quando houver parcelas em aberto ou clientes sem plano/i,
      ),
    ).toBeInTheDocument()
  })

  it("renders the existing queue-empty-with-panel copy unchanged", () => {
    render(<ReceivablesEmpty kind="queue-empty-with-panel" />)
    expect(
      screen.getByText("Nenhuma parcela a cobrar agora."),
    ).toBeInTheDocument()
  })

  describe("kind='filtered-empty' (active traveler filter)", () => {
    it("honest copy: makes it clear the empty state is scoped to this person", () => {
      render(<ReceivablesEmpty kind="filtered-empty" />)
      expect(
        screen.getByText(/nenhuma parcela para esta pessoa/i),
      ).toBeInTheDocument()
    })

    it("does not echo the existing no-work copy", () => {
      render(<ReceivablesEmpty kind="filtered-empty" />)
      expect(
        screen.queryByText(/nada a cobrar no momento\./i),
      ).not.toBeInTheDocument()
      expect(
        screen.queryByText(/nenhuma parcela a cobrar agora\./i),
      ).not.toBeInTheDocument()
    })
  })
})
