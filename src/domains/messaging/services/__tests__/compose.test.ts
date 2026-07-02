import { describe, it, expect } from "vitest"
import { composeWhatsApp } from "../compose"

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
