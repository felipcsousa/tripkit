import { describe, it, expect } from "vitest"
import { variableSchema } from "../variable"

describe("variableSchema", () => {
  it("aceita variável string válida", () => {
    const parsed = variableSchema.safeParse({ name: "nome", type: "string" })
    expect(parsed.success).toBe(true)
  })

  it("aceita enum com options", () => {
    const parsed = variableSchema.safeParse({
      name: "forma",
      type: "enum",
      options: ["pix", "cartao"],
    })
    expect(parsed.success).toBe(true)
  })

  it("rejeita enum sem options", () => {
    const parsed = variableSchema.safeParse({ name: "forma", type: "enum" })
    expect(parsed.success).toBe(false)
  })

  it("rejeita nome com mais de 60 caracteres", () => {
    const parsed = variableSchema.safeParse({ name: "a".repeat(61), type: "string" })
    expect(parsed.success).toBe(false)
  })

  it("rejeita nome com caracteres inválidos (espaço)", () => {
    const parsed = variableSchema.safeParse({ name: "com espaco", type: "string" })
    expect(parsed.success).toBe(false)
  })

  it("rejeita nome começando com dígito", () => {
    const parsed = variableSchema.safeParse({ name: "1abc", type: "string" })
    expect(parsed.success).toBe(false)
  })

  it("rejeita tipo inválido", () => {
    const parsed = variableSchema.safeParse({ name: "x", type: "blob" })
    expect(parsed.success).toBe(false)
  })

  it("rejeita options com mais de 50 itens (cardinalidade)", () => {
    const parsed = variableSchema.safeParse({
      name: "x",
      type: "enum",
      options: Array.from({ length: 51 }, (_, i) => `opt${i}`),
    })
    expect(parsed.success).toBe(false)
  })

  it("rejeita options em tipo não-enum (string)", () => {
    const parsed = variableSchema.safeParse({
      name: "x",
      type: "string",
      options: ["silently", "ignored"],
    })
    expect(parsed.success).toBe(false)
  })

  it("rejeita options em tipo não-enum (number)", () => {
    const parsed = variableSchema.safeParse({
      name: "x",
      type: "number",
      options: ["1", "2"],
    })
    expect(parsed.success).toBe(false)
  })
})
