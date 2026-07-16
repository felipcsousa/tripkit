import { describe, it, expect } from "vitest"
import {
  hasPlaceholder,
  PLACEHOLDER_RE,
  validateTemplateBody,
} from "../template-context"

describe("hasPlaceholder", () => {
  it("retorna true quando o texto contém pelo menos um {{...}}", () => {
    expect(hasPlaceholder("Olá {{nome}}")).toBe(true)
    expect(hasPlaceholder("Lembrete: o {{viagem}} vence amanhã.")).toBe(true)
  })

  it("retorna false quando não há tokens", () => {
    expect(hasPlaceholder("Olá Maria, tudo bem?")).toBe(false)
    expect(hasPlaceholder("")).toBe(false)
  })

  it("é seguro chamar várias vezes em sequência (sem lastIndex residual)", () => {
    const text = "Oi {{nome}}"
    expect(hasPlaceholder(text)).toBe(true)
    expect(hasPlaceholder(text)).toBe(true)
    expect(hasPlaceholder(text)).toBe(true)
  })

  it("retorna false para chaves simples {x} (não é placeholder de template)", () => {
    expect(hasPlaceholder("{nome}")).toBe(false)
    expect(hasPlaceholder("{ {nome} }")).toBe(false)
  })
})

describe("PLACEHOLDER_RE", () => {
  it("é global — encontra todas as ocorrências via matchAll", () => {
    const matches = Array.from(
      "Oi {{nome}} sobre {{viagem}} e {{nome}}".matchAll(PLACEHOLDER_RE)
    )
    expect(matches.map((m) => m[1])).toEqual(["nome", "viagem", "nome"])
  })

  it("suporta replace em sequência (o flag /g não acumula lastIndex)", () => {
    const out = "Olá {{nome}}".replace(PLACEHOLDER_RE, "[$1]")
    expect(out).toBe("Olá [nome]")
  })
})

describe("validateTemplateBody", () => {
  it("retorna ok: true quando o corpo de lead usa apenas variáveis permitidas", () => {
    expect(validateTemplateBody("lead", "Oi {{nome}}, sobre {{viagem}}")).toEqual({
      ok: true,
    })
  })

  it("retorna ok: true quando o corpo de cobranca usa apenas variáveis permitidas", () => {
    expect(
      validateTemplateBody(
        "cobranca",
        "Oi {{nome}}, {{viagem}} - {{valor}} até {{vencimento}}"
      )
    ).toEqual({ ok: true })
  })

  it("retorna ok: true para corpo sem tokens", () => {
    expect(validateTemplateBody("lead", "Mensagem fixa sem variáveis")).toEqual({
      ok: true,
    })
  })

  it("retorna unknownVariables para variável não permitida em lead", () => {
    expect(validateTemplateBody("lead", "Oi {{nome}}, sobre {{valor}}")).toEqual({
      ok: false,
      unknownVariables: ["valor"],
    })
  })

  it("retorna unknownVariables para todas as variáveis não permitidas em cobranca", () => {
    expect(
      validateTemplateBody(
        "cobranca",
        "Oi {{nome}} {{telefone}}, {{viagem}} - {{valor}} até {{vencimento}} {{cpf}}"
      )
    ).toEqual({
      ok: false,
      unknownVariables: ["telefone", "cpf"],
    })
  })

  it("deduplica tokens repetidos no relatório de desconhecidas", () => {
    expect(
      validateTemplateBody(
        "lead",
        "{{valor}} {{nome}} {{valor}} {{valor}}"
      )
    ).toEqual({
      ok: false,
      unknownVariables: ["valor"],
    })
  })

  it("preserva a ordem de primeira aparição dos tokens", () => {
    expect(
      validateTemplateBody(
        "cobranca",
        "{{cpf}} {{telefone}} {{cpf}} {{telefone}}"
      )
    ).toEqual({
      ok: false,
      unknownVariables: ["cpf", "telefone"],
    })
  })
})