import { describe, it, expect } from "vitest"
import {
  composeWhatsApp,
  renderTemplateForContext,
  composeEditedWhatsApp,
} from "../compose"

const baseTemplate = {
  body: "Olá {{nome}}, sua viagem para {{destino}} está confirmada!",
  variables: [
    { name: "nome", type: "string" as const },
    { name: "destino", type: "string" as const },
  ],
}

describe("composeWhatsApp", () => {
  it("renderiza e produz URL wa.me com phone normalizado e texto codificado", () => {
    const result = composeWhatsApp({
      template: baseTemplate,
      values: { nome: "Maria", destino: "Paris" },
      phone: "(11) 99999-8888",
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.url).toBe(
        "https://wa.me/5511999998888?text=Ol%C3%A1%20Maria%2C%20sua%20viagem%20para%20Paris%20est%C3%A1%20confirmada!"
      )
      // body is the rendered text (preview === send, by construction)
      expect(result.body).toBe(
        "Olá Maria, sua viagem para Paris está confirmada!"
      )
    }
  })

  it("usa placeholder para variável ausente (não bloqueia)", () => {
    const result = composeWhatsApp({
      template: baseTemplate,
      values: { nome: "Maria" },
      phone: "11999998888",
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      // destino ausente vira placeholder [destino] (não bloqueia o compose)
      expect(decodeURIComponent(result.url)).toContain("[destino]")
      expect(decodeURIComponent(result.url)).toContain("Maria")
    }
  })

  it("retorna invalid_phone para phone inválido/curto", () => {
    const result = composeWhatsApp({
      template: { body: "Oi", variables: [] },
      values: {},
      phone: "123",
    })
    expect(result).toEqual({ ok: false, reason: "invalid_phone" })
  })

  it("ignora invalid_var em placeholder mode (mostra [valor] no preview)", () => {
    // `composeWhatsApp` always renders in placeholder mode (missing or
    // invalid values become `[name]` so the user can still preview + send
    // a draft). Only `too_long` and `invalid_phone` block the CTA.
    const result = composeWhatsApp({
      template: {
        body: "{{valor}}",
        variables: [{ name: "valor", type: "number" as const }],
      },
      values: { valor: "abc" },
      phone: "11999998888",
    })
    expect(result).toEqual({
      ok: true,
      body: "[valor]",
      url: expect.stringContaining("wa.me/5511999998888"),
    })
  })

  it("retorna too_long quando o body excede 4096", () => {
    const result = composeWhatsApp({
      template: { body: "a".repeat(4097), variables: [] },
      values: {},
      phone: "11999998888",
    })
    expect(result).toEqual({ ok: false, reason: "too_long" })
  })
})

describe("renderTemplateForContext", () => {
  it("renderiza com valores fornecidos em modo estrito (sem placeholders)", () => {
    const result = renderTemplateForContext(baseTemplate, {
      nome: "Maria",
      destino: "Paris",
    })
    expect(result).toEqual({
      ok: true,
      body: "Olá Maria, sua viagem para Paris está confirmada!",
    })
  })

  it("falha quando uma variável está ausente (modo estrito, nunca placeholder)", () => {
    const result = renderTemplateForContext(baseTemplate, { nome: "Maria" })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.reason).toBe("missing_var")
      expect(result.name).toBe("destino")
    }
  })

  it("falha quando um valor não é coercível ao tipo declarado", () => {
    const result = renderTemplateForContext(
      {
        body: "{{valor}}",
        variables: [{ name: "valor", type: "number" as const }],
      },
      { valor: "abc" },
    )
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.reason).toBe("invalid_var")
      expect(result.name).toBe("valor")
    }
  })
})

describe("composeEditedWhatsApp", () => {
  it("produz URL wa.me com texto editado e phone válido", () => {
    const result = composeEditedWhatsApp({
      phone: "(11) 99999-8888",
      message: "Olá Maria, confirme sua viagem!",
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.url).toContain("wa.me/5511999998888")
      expect(decodeURIComponent(result.url)).toContain("Olá Maria, confirme sua viagem!")
    }
  })

  it("retorna empty_message quando o texto está vazio", () => {
    const result = composeEditedWhatsApp({
      phone: "11999998888",
      message: "",
    })
    expect(result).toEqual({ ok: false, reason: "empty_message" })
  })

  it("retorna empty_message quando o texto é só whitespace", () => {
    const result = composeEditedWhatsApp({
      phone: "11999998888",
      message: "   \n  ",
    })
    expect(result).toEqual({ ok: false, reason: "empty_message" })
  })

  it("retorna residual_placeholder quando o texto contém {{...}} não resolvido", () => {
    // O compositor nunca deve habilitar o envio se o usuário deixou
    // placeholders residuais ({{nome}}, {{viagem}}, etc.). O render engine
    // usa o mesmo regex para detectar placeholders no template body.
    const result = composeEditedWhatsApp({
      phone: "11999998888",
      message: "Olá {{nome}}, sua viagem está confirmada!",
    })
    expect(result).toEqual({ ok: false, reason: "residual_placeholder" })
  })

  it("retorna residual_placeholder mesmo com placeholder cercado por texto", () => {
    const result = composeEditedWhatsApp({
      phone: "11999998888",
      message: "Lembrete: o {{viagem}} vence amanhã.",
    })
    expect(result).toEqual({ ok: false, reason: "residual_placeholder" })
  })

  it("não bloqueia texto sem placeholders (validação só aplica quando há {{...}})", () => {
    const result = composeEditedWhatsApp({
      phone: "11999998888",
      message: "Olá Maria, sua viagem está confirmada!",
    })
    expect(result.ok).toBe(true)
  })

  it("too_long é verificado após empty/placeholder (placeholder em texto curto bloqueia primeiro)", () => {
    // Se o texto é vazio OU contém placeholder, retorna antes de checar
    // tamanho. Aqui confirma que residual_placeholder precede too_long.
    const result = composeEditedWhatsApp({
      phone: "11999998888",
      message: "{{nome}}",
    })
    expect(result).toEqual({ ok: false, reason: "residual_placeholder" })
  })

  it("retorna too_long quando o texto excede 4096", () => {
    const result = composeEditedWhatsApp({
      phone: "11999998888",
      message: "a".repeat(4097),
    })
    expect(result).toEqual({ ok: false, reason: "too_long" })
  })

  it("retorna invalid_phone para phone inválido", () => {
    const result = composeEditedWhatsApp({
      phone: "123",
      message: "Olá!",
    })
    expect(result).toEqual({ ok: false, reason: "invalid_phone" })
  })
})
