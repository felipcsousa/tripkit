import { describe, it, expect } from "vitest"
import { sanitizeErrorMessage } from "../feedback"

describe("feedback sanitizer", () => {
  it("returns the raw message for plain Portuguese strings", () => {
    expect(sanitizeErrorMessage("Viagem não encontrada.")).toBe("Viagem não encontrada.")
  })

  it("falls back to the generic message for technical errors", () => {
    expect(sanitizeErrorMessage("PGRST116 not found")).toBe(
      "Algo deu errado. Tente novamente em instantes."
    )
    expect(sanitizeErrorMessage("SupabaseAuthError: invalid jwt")).toBe(
      "Algo deu errado. Tente novamente em instantes."
    )
    expect(sanitizeErrorMessage("https://example.com failed")).toBe(
      "Algo deu errado. Tente novamente em instantes."
    )
    expect(sanitizeErrorMessage("PostgrestException at line 12")).toBe(
      "Algo deu errado. Tente novamente em instantes."
    )
  })

  it("preserves legitimate pt-BR error messages with numbers", () => {
    // Regression: the previous catch-all /\b\d{3}\b/ matched any 3-digit
    // number (e.g. "Limite de 100 reservas" or "R$ 1.234,56") and forced
    // the generic fallback, leaking the false impression of an error.
    expect(sanitizeErrorMessage("Limite de 100 reservas.")).toBe(
      "Limite de 100 reservas."
    )
    expect(sanitizeErrorMessage("R$ 1.234,56")).toBe("R$ 1.234,56")
    expect(sanitizeErrorMessage("Senha precisa de pelo menos 8 caracteres.")).toBe(
      "Senha precisa de pelo menos 8 caracteres."
    )
  })

  it("falls back when input is empty, oversized, or not a string", () => {
    expect(sanitizeErrorMessage("")).toBe("Algo deu errado. Tente novamente em instantes.")
    expect(sanitizeErrorMessage("a".repeat(500))).toBe(
      "Algo deu errado. Tente novamente em instantes."
    )
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(sanitizeErrorMessage(undefined as any)).toBe(
      "Algo deu errado. Tente novamente em instantes."
    )
  })
})
