import { describe, it, expect } from "vitest"
import { groupTemplatesByCategory } from "../group-templates"
import type { MessageTemplate } from "../../types"

function tpl(
  id: string,
  category: string,
  sortOrder: number,
  status: "draft" | "published" = "published"
): MessageTemplate {
  return {
    id,
    name: id,
    description: null,
    category,
    channel: "whatsapp",
    context: "lead",
    body: "Oi",
    variables: [],
    sortOrder,
    status,
    isSystem: true,
  }
}

describe("groupTemplatesByCategory", () => {
  it("agrupa por categoria preservando a ordem de chegada e a ordem interna", () => {
    const groups = groupTemplatesByCategory([
      tpl("a", "inscricao", 10),
      tpl("b", "pagamento", 20),
      tpl("c", "inscricao", 5),
    ])
    expect(groups.map((g) => g.category)).toEqual(["inscricao", "pagamento"])
    expect(groups[0]?.templates.map((t) => t.id)).toEqual(["a", "c"])
    expect(groups[1]?.templates.map((t) => t.id)).toEqual(["b"])
  })

  it("retorna array vazio quando não há templates", () => {
    expect(groupTemplatesByCategory([])).toEqual([])
  })

  it("lida com todos os templates em uma única categoria", () => {
    const groups = groupTemplatesByCategory([
      tpl("a", "inscricao", 10),
      tpl("b", "inscricao", 20),
    ])
    expect(groups).toHaveLength(1)
    expect(groups[0]?.category).toBe("inscricao")
    expect(groups[0]?.templates.map((t) => t.id)).toEqual(["a", "b"])
  })

  it("preserva a ordem de inserção da primeira ocorrência entre categorias", () => {
    // First-seen order is what the picker renders. Mix categories so
    // insertion order differs from alphabetical order.
    const groups = groupTemplatesByCategory([
      tpl("a", "zulu", 10),
      tpl("b", "alpha", 20),
      tpl("c", "mike", 30),
    ])
    expect(groups.map((g) => g.category)).toEqual(["zulu", "alpha", "mike"])
  })

  it("ordena templates dentro do grupo por sortOrder (contrato do caller)", () => {
    // The function is order-preserving within a group, not re-sorting.
    // The repository is the layer responsible for sort_order. Pin the
    // contract here so a future "let's also sort inside the group"
    // PR is deliberate.
    const groups = groupTemplatesByCategory([
      tpl("a", "inscricao", 30),
      tpl("b", "inscricao", 10),
      tpl("c", "inscricao", 20),
    ])
    expect(groups[0]?.templates.map((t) => t.id)).toEqual(["a", "b", "c"])
  })
})
