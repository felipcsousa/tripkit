import { describe, it, expect } from "vitest"
import { messageTemplateInputSchema } from "../message-template"

const validBase = {
  name: "Confirmação rápida",
  category: "cobranca",
  context: "cobranca" as const,
  body: "Oi {{nome}}, sua parcela de {{valor}} vence em {{vencimento}}.",
  channel: "whatsapp" as const,
}

describe("messageTemplateInputSchema", () => {
  it("aceita payload válido completo (com descrição)", () => {
    const result = messageTemplateInputSchema.safeParse({
      ...validBase,
      description: "Lembrete amigável de vencimento",
    })
    expect(result.success).toBe(true)
  })

  it("aceita payload sem descrição (opcional)", () => {
    const result = messageTemplateInputSchema.safeParse(validBase)
    expect(result.success).toBe(true)
  })

  it("rejeita name com mais de 120 caracteres", () => {
    const result = messageTemplateInputSchema.safeParse({
      ...validBase,
      name: "a".repeat(121),
    })
    expect(result.success).toBe(false)
  })

  it("rejeita description com mais de 280 caracteres", () => {
    const result = messageTemplateInputSchema.safeParse({
      ...validBase,
      description: "d".repeat(281),
    })
    expect(result.success).toBe(false)
  })

  it("aceita description com exatamente 280 caracteres", () => {
    const result = messageTemplateInputSchema.safeParse({
      ...validBase,
      description: "d".repeat(280),
    })
    expect(result.success).toBe(true)
  })

  it("rejeita category com mais de 60 caracteres", () => {
    const result = messageTemplateInputSchema.safeParse({
      ...validBase,
      category: "c".repeat(61),
    })
    expect(result.success).toBe(false)
  })

  it("rejeita context fora de 'lead' | 'cobranca'", () => {
    const result = messageTemplateInputSchema.safeParse({
      ...validBase,
      context: "marketing",
    })
    expect(result.success).toBe(false)
  })

  it("aceita context 'lead'", () => {
    const result = messageTemplateInputSchema.safeParse({
      ...validBase,
      context: "lead",
      body: "Oi {{nome}}, sobre {{viagem}}",
    })
    expect(result.success).toBe(true)
  })

  it("aceita context 'cobranca'", () => {
    const result = messageTemplateInputSchema.safeParse({
      ...validBase,
      context: "cobranca",
    })
    expect(result.success).toBe(true)
  })

  it("rejeita body com mais de 4096 caracteres", () => {
    const result = messageTemplateInputSchema.safeParse({
      ...validBase,
      body: "a".repeat(4097),
    })
    expect(result.success).toBe(false)
  })

  it("aceita body com exatamente 4096 caracteres", () => {
    const result = messageTemplateInputSchema.safeParse({
      ...validBase,
      body: "a".repeat(4096),
    })
    expect(result.success).toBe(true)
  })

  it("rejeita channel diferente de 'whatsapp'", () => {
    const result = messageTemplateInputSchema.safeParse({
      ...validBase,
      channel: "sms",
    })
    expect(result.success).toBe(false)
  })

  it("rejeita body de cobranca com variável não permitida", () => {
    const result = messageTemplateInputSchema.safeParse({
      ...validBase,
      context: "cobranca",
      body: "Oi {{nome}}, vencimento {{vencimento}} - cpf {{cpf}}",
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      const bodyIssues = result.error.issues.filter((i) => i.path[0] === "body")
      expect(bodyIssues.length).toBeGreaterThan(0)
      expect(bodyIssues.some((i) => /cpf/.test(i.message))).toBe(true)
    }
  })

  it("rejeita body de lead com variável exclusiva de cobranca", () => {
    const result = messageTemplateInputSchema.safeParse({
      ...validBase,
      context: "lead",
      body: "Oi {{nome}}, {{viagem}} - valor {{valor}}",
    })
    expect(result.success).toBe(false)
  })

  it("ignora / não aceita o campo variables enviado pelo cliente", () => {
    const result = messageTemplateInputSchema.safeParse({
      ...validBase,
      variables: [{ name: "qualquer", type: "string" }],
    })
    expect(result.success).toBe(true)
    if (result.success) {
      expect((result.data as Record<string, unknown>).variables).toBeUndefined()
    }
  })
})