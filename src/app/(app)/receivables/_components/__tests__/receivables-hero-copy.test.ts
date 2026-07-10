// @vitest-environment node
import { describe, it, expect } from "vitest"
import {
  buildReceivablesHeroContext,
  buildReceivablesOverdueSub,
} from "../receivables-hero-copy"

describe("buildReceivablesHeroContext", () => {
  it("empty month copy when no pending and no overdue", () => {
    expect(
      buildReceivablesHeroContext({
        pendingCount: 0,
        overdueCount: 0,
        overdueCents: 0,
      }),
    ).toBe("Nenhuma parcela prevista para este mês.")
  })

  it("singular previsto with no overdue", () => {
    expect(
      buildReceivablesHeroContext({
        pendingCount: 1,
        overdueCount: 0,
        overdueCents: 0,
      }),
    ).toBe("1 previsto · nenhuma em atraso")
  })

  it("plural previstos with overdue amount", () => {
    expect(
      buildReceivablesHeroContext({
        pendingCount: 2,
        overdueCount: 1,
        overdueCents: 15000,
      }),
    ).toMatch(/^2 previstos · 1 em atraso \(R\$\s*150,00\)$/)
  })

  it("zero previsto with overdue only", () => {
    expect(
      buildReceivablesHeroContext({
        pendingCount: 0,
        overdueCount: 3,
        overdueCents: 9900,
      }),
    ).toMatch(/^0 previsto · 3 em atraso \(R\$\s*99,00\)$/)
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
