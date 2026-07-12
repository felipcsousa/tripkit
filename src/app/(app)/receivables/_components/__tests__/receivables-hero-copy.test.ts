// @vitest-environment node
import { describe, it, expect } from "vitest"
import {
  buildReceivablesHeroContext,
  buildReceivablesOverdueSub,
} from "../receivables-hero-copy"

describe("buildReceivablesHeroContext", () => {
  it("empty copy when no pending and no overdue", () => {
    expect(
      buildReceivablesHeroContext(0, 0, 0),
    ).toBe("Nenhuma parcela prevista.")
  })

  it("singular previsto with no overdue", () => {
    expect(
      buildReceivablesHeroContext(1, 0, 0),
    ).toBe("1 previsto · nenhuma em atraso")
  })

  it("plural previstos with overdue amount", () => {
    expect(
      buildReceivablesHeroContext(2, 1, 15000),
    ).toMatch(/^2 previstos · 1 em atraso \(R\$\s*150,00\)$/)
  })

  it("zero pending with overdue only", () => {
    expect(
      buildReceivablesHeroContext(0, 3, 9900),
    ).toMatch(/^Nenhum previsto · 3 em atraso \(R\$\s*99,00\)$/)
  })
})

describe("buildReceivablesOverdueSub", () => {
  it("zero overdue", () => {
    expect(buildReceivablesOverdueSub(0)).toBe("Sem pendências")
  })

  it("singular overdue", () => {
    expect(buildReceivablesOverdueSub(1)).toBe(
      "1 parcela vencida · confira na lista abaixo",
    )
  })

  it("plural overdue", () => {
    expect(buildReceivablesOverdueSub(4)).toBe(
      "4 parcelas vencidas · confira na lista abaixo",
    )
  })
})
