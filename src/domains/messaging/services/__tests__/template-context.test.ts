import { describe, it, expect } from "vitest"
import {
  templateVariablesFor,
  validateTemplateBody,
} from "../template-context"

describe("templateVariablesFor", () => {
  it("retorna nome e viagem (string) para lead", () => {
    expect(templateVariablesFor("lead").map((item) => item.name)).toEqual([
      "nome",
      "viagem",
    ])
    for (const v of templateVariablesFor("lead")) {
      expect(v.type).toBe("string")
    }
  })

  it("retorna nome, viagem, valor e vencimento (todos string) para cobranca", () => {
    expect(templateVariablesFor("cobranca").map((item) => item.name)).toEqual([
      "nome",
      "viagem",
      "valor",
      "vencimento",
    ])
    for (const v of templateVariablesFor("cobranca")) {
      expect(v.type).toBe("string")
    }
  })

  it("retorna instâncias frescas (não mutáveis entre chamadas)", () => {
    const a = templateVariablesFor("lead")
    const b = templateVariablesFor("lead")
    expect(a).not.toBe(b)
    expect(a).toEqual(b)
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