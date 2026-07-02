import { describe, it, expect } from "vitest"
import { render } from "../render"

describe("render — substituição núcleo", () => {
  it("substitui uma variável simples em texto plano (whatsapp)", () => {
    const result = render({
      body: "Olá {{name}}!",
      variables: [{ name: "name", type: "string" }],
      values: { name: "Maria" },
      channel: "whatsapp",
    })
    expect(result).toEqual({ ok: true, subject: null, body: "Olá Maria!" })
  })

  it("substitui múltiplas variáveis", () => {
    const result = render({
      body: "{{saudacao}} {{nome}}, sua viagem para {{destino}} está confirmada.",
      variables: [
        { name: "saudacao", type: "string" },
        { name: "nome", type: "string" },
        { name: "destino", type: "string" },
      ],
      values: { saudacao: "Olá", nome: "João", destino: "Paris" },
      channel: "whatsapp",
    })
    expect(result).toEqual({
      ok: true,
      subject: null,
      body: "Olá João, sua viagem para Paris está confirmada.",
    })
  })

  it("preserva unicode e acentos", () => {
    const result = render({
      body: "Olá {{nome}}, caféçação ãõç — R$ 1.000,00",
      variables: [{ name: "nome", type: "string" }],
      values: { nome: "Jõão" },
      channel: "whatsapp",
    })
    expect(result).toEqual({
      ok: true,
      subject: null,
      body: "Olá Jõão, caféçação ãõç — R$ 1.000,00",
    })
  })
})

describe("render — variável ausente", () => {
  it("mostra placeholder [name] no modo placeholder", () => {
    const result = render({
      body: "Olá {{nome}}!",
      variables: [{ name: "nome", type: "string" }],
      values: {},
      channel: "whatsapp",
      missingVarMode: "placeholder",
    })
    expect(result).toEqual({ ok: true, subject: null, body: "Olá [nome]!" })
  })

  it("retorna missing_var no modo erro (padrão)", () => {
    const result = render({
      body: "Olá {{nome}}!",
      variables: [{ name: "nome", type: "string" }],
      values: {},
      channel: "whatsapp",
    })
    expect(result).toEqual({ ok: false, kind: "missing_var", name: "nome" })
  })

  it("trata valor null como ausente", () => {
    const result = render({
      body: "Olá {{nome}}!",
      variables: [{ name: "nome", type: "string" }],
      values: { nome: null },
      channel: "whatsapp",
      missingVarMode: "placeholder",
    })
    expect(result).toEqual({ ok: true, subject: null, body: "Olá [nome]!" })
  })
})

describe("render — limite de tamanho", () => {
  it("retorna too_long quando o body excede o limite (default 4096)", () => {
    const body = "a".repeat(4097)
    const result = render({ body, variables: [], values: {}, channel: "whatsapp" })
    expect(result).toEqual({ ok: false, kind: "too_long", limit: 4096, actual: 4097 })
  })

  it("aceita body exatamente no limite", () => {
    const body = "a".repeat(4096)
    const result = render({ body, variables: [], values: {}, channel: "whatsapp" })
    expect(result).toEqual({ ok: true, subject: null, body })
  })

  it("respeita limite customizado", () => {
    const body = "a".repeat(11)
    const result = render({ body, variables: [], values: {}, channel: "whatsapp", limit: 10 })
    expect(result).toEqual({ ok: false, kind: "too_long", limit: 10, actual: 11 })
  })
})

describe("render — contratos de segurança", () => {
  it("NÃO re-parseia valores que contêm delimitadores (no-recursion)", () => {
    const result = render({
      body: "{{a}}",
      variables: [
        { name: "a", type: "string" },
        { name: "b", type: "string" },
      ],
      values: { a: "{{b}}", b: "SEGREDO" },
      channel: "whatsapp",
    })
    expect(result).toEqual({ ok: true, subject: null, body: "{{b}}" })
  })

  it("deixa literal uma referência a variável não declarada no body", () => {
    const result = render({
      body: "Oi {{desconhecida}}",
      variables: [],
      values: {},
      channel: "whatsapp",
      missingVarMode: "placeholder",
    })
    expect(result).toEqual({ ok: true, subject: null, body: "Oi {{desconhecida}}" })
  })
})

describe("render — validação de tipos", () => {
  it("rejeita valor de enum fora do allowlist", () => {
    const result = render({
      body: "Forma: {{forma}}",
      variables: [{ name: "forma", type: "enum", options: ["pix", "cartao"] }],
      values: { forma: "dinheiro" },
      channel: "whatsapp",
    })
    expect(result).toEqual({ ok: false, kind: "invalid_var", name: "forma", expected: "enum" })
  })

  it("aceita valor de enum válido", () => {
    const result = render({
      body: "Forma: {{forma}}",
      variables: [{ name: "forma", type: "enum", options: ["pix", "cartao"] }],
      values: { forma: "pix" },
      channel: "whatsapp",
    })
    expect(result).toEqual({ ok: true, subject: null, body: "Forma: pix" })
  })

  it("rejeita valor não-numérico para tipo number", () => {
    const result = render({
      body: "Valor: {{valor}}",
      variables: [{ name: "valor", type: "number" }],
      values: { valor: "abc" },
      channel: "whatsapp",
    })
    expect(result).toEqual({ ok: false, kind: "invalid_var", name: "valor", expected: "number" })
  })

  it("aceita número e renderiza", () => {
    const result = render({
      body: "Valor: {{valor}}",
      variables: [{ name: "valor", type: "number" }],
      values: { valor: 1500.5 },
      channel: "whatsapp",
    })
    expect(result).toEqual({ ok: true, subject: null, body: "Valor: 1500.5" })
  })

  it("rejeita string vazia para tipo number (não renderiza 0)", () => {
    const result = render({
      body: "{{valor}}",
      variables: [{ name: "valor", type: "number" }],
      values: { valor: "" },
      channel: "whatsapp",
    })
    expect(result).toEqual({ ok: false, kind: "invalid_var", name: "valor", expected: "number" })
  })

  it("rejeita valor inválido para tipo boolean", () => {
    const result = render({
      body: "Confirmado: {{ok}}",
      variables: [{ name: "ok", type: "boolean" }],
      values: { ok: "sim" },
      channel: "whatsapp",
    })
    expect(result).toEqual({ ok: false, kind: "invalid_var", name: "ok", expected: "boolean" })
  })

  it("rejeita valor não-lista para tipo list", () => {
    const result = render({
      body: "Itens: {{itens}}",
      variables: [{ name: "itens", type: "list" }],
      values: { itens: "nao é lista" },
      channel: "whatsapp",
    })
    expect(result).toEqual({ ok: false, kind: "invalid_var", name: "itens", expected: "list" })
  })

  it("renderiza list como join por vírgula", () => {
    const result = render({
      body: "Itens: {{itens}}",
      variables: [{ name: "itens", type: "list" }],
      values: { itens: ["Pix", "Cartão"] },
      channel: "whatsapp",
    })
    expect(result).toEqual({ ok: true, subject: null, body: "Itens: Pix, Cartão" })
  })

  it("renderiza list single-element sem separador", () => {
    const result = render({
      body: "{{itens}}",
      variables: [{ name: "itens", type: "list" }],
      values: { itens: ["Pix"] },
      channel: "whatsapp",
    })
    expect(result).toEqual({ ok: true, subject: null, body: "Pix" })
  })

  it("renderiza list vazia como string vazia", () => {
    const result = render({
      body: "[{{itens}}]",
      variables: [{ name: "itens", type: "list" }],
      values: { itens: [] },
      channel: "whatsapp",
    })
    expect(result).toEqual({ ok: true, subject: null, body: "[]" })
  })

  it("rejeita data inválida para tipo date", () => {
    const result = render({
      body: "Data: {{data}}",
      variables: [{ name: "data", type: "date" }],
      values: { data: "nao-data" },
      channel: "whatsapp",
    })
    expect(result).toEqual({ ok: false, kind: "invalid_var", name: "data", expected: "date" })
  })

  it("normaliza data string (ISO) para toISOString() canônico", () => {
    const result = render({
      body: "Data: {{data}}",
      variables: [{ name: "data", type: "date" }],
      values: { data: "2026-07-01T10:00:00.000Z" },
      channel: "whatsapp",
    })
    expect(result).toEqual({
      ok: true,
      subject: null,
      body: "Data: 2026-07-01T10:00:00.000Z",
    })
  })

  it("normaliza Date instance para toISOString() canônico", () => {
    const d = new Date("2026-07-01T10:00:00.000Z")
    const result = render({
      body: "Data: {{data}}",
      variables: [{ name: "data", type: "date" }],
      values: { data: d },
      channel: "whatsapp",
    })
    expect(result).toEqual({
      ok: true,
      subject: null,
      body: "Data: 2026-07-01T10:00:00.000Z",
    })
  })

  it("em placeholder mode trata invalid_var igual a missing_var (assimetria fechada)", () => {
    const result = render({
      body: "Valor: {{valor}}",
      variables: [{ name: "valor", type: "number" }],
      values: { valor: "não-numérico" },
      channel: "whatsapp",
      missingVarMode: "placeholder",
    })
    expect(result).toEqual({
      ok: true,
      subject: null,
      body: "Valor: [valor]",
    })
  })

  it("em placeholder mode não reporta firstError mesmo com múltiplas variáveis inválidas", () => {
    const result = render({
      body: "A={{a}} B={{b}}",
      variables: [
        { name: "a", type: "number" },
        { name: "b", type: "number" },
      ],
      values: { a: "x", b: "y" },
      channel: "whatsapp",
      missingVarMode: "placeholder",
    })
    expect(result).toEqual({
      ok: true,
      subject: null,
      body: "A=[a] B=[b]",
    })
  })
})

describe("render — escape por canal", () => {
  it("whatsapp mantém texto plano (sem escape HTML)", () => {
    const result = render({
      body: "{{x}}",
      variables: [{ name: "x", type: "string" }],
      values: { x: "<script>alert(1)</script>" },
      channel: "whatsapp",
    })
    expect(result).toEqual({
      ok: true,
      subject: null,
      body: "<script>alert(1)</script>",
    })
  })

  it("email escapa HTML no body", () => {
    const result = render({
      body: "{{x}}",
      variables: [{ name: "x", type: "string" }],
      values: { x: "<b>nome</b> & cia" },
      channel: "email",
    })
    expect(result).toEqual({ ok: true, subject: null, body: "&lt;b&gt;nome&lt;/b&gt; &amp; cia" })
  })

  it("email substitui e escapa o subject", () => {
    const result = render({
      subject: "Olá {{x}}",
      body: "corpo",
      variables: [{ name: "x", type: "string" }],
      values: { x: "<nome>" },
      channel: "email",
    })
    expect(result).toEqual({ ok: true, subject: "Olá &lt;nome&gt;", body: "corpo" })
  })
})

describe("render — smoke", () => {
  it("renderiza 1000 variáveis em passada única sem recursão", () => {
    const variables = Array.from(
      { length: 1000 },
      (_, i) => ({ name: `v${i}`, type: "string" as const })
    )
    const values = Object.fromEntries(variables.map((v) => [v.name, v.name.toUpperCase()]))
    const body = variables.map((v) => `{{${v.name}}}`).join(" ")
    const result = render({ body, variables, values, channel: "whatsapp", limit: 100000 })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.body.startsWith("V0 V1")).toBe(true)
      expect(result.body.endsWith("V998 V999")).toBe(true)
      expect(result.body.split(" ").length).toBe(1000)
    }
  })
})
