import { describe, it, expect, vi, beforeEach } from "vitest"

const toastMock = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  warning: vi.fn(),
  info: vi.fn(),
  loading: vi.fn(() => "loading-id"),
  dismiss: vi.fn(),
}))

vi.mock("sonner", () => ({
  toast: toastMock,
}))

import {
  sanitizeErrorMessage,
  showError,
  showInfo,
  showLoading,
  showQuickSuccess,
  showSuccess,
  showWarning,
  dismissToast,
} from "../feedback"

beforeEach(() => {
  for (const fn of Object.values(toastMock)) {
    if (typeof fn === "function" && "mockClear" in fn) fn.mockClear()
  }
})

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

describe("toast wrappers", () => {
  it("showSuccess forwards the message to toast.success", () => {
    showSuccess("Saved", { description: "ok" })
    expect(toastMock.success).toHaveBeenCalledWith("Saved", { description: "ok" })
  })

  it("showQuickSuccess uses the 1800ms duration", () => {
    showQuickSuccess("Quick")
    expect(toastMock.success).toHaveBeenCalledWith("Quick", { duration: 1800 })
  })

  it("showError sanitizes a string input before passing it to toast.error", () => {
    showError("PGRST116 not found")
    expect(toastMock.error).toHaveBeenCalledWith(
      "Algo deu errado. Tente novamente em instantes.",
      undefined
    )
  })

  it("showError sanitizes an Error's message before passing it to toast.error", () => {
    showError(new Error("plain text error"))
    expect(toastMock.error).toHaveBeenCalledWith("plain text error", undefined)
  })

  it("showError falls back to the generic message for non-string / non-Error inputs", () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    showError({ code: 42 } as any)
    expect(toastMock.error).toHaveBeenCalledWith(
      "Algo deu errado. Tente novamente em instantes.",
      undefined
    )
  })

  it("showError forwards the description option", () => {
    showError("plain", { description: "extra" })
    expect(toastMock.error).toHaveBeenCalledWith("plain", { description: "extra" })
  })

  it("showWarning forwards to toast.warning", () => {
    showWarning("Heads up")
    expect(toastMock.warning).toHaveBeenCalledWith("Heads up", undefined)
  })

  it("showInfo forwards to toast.info", () => {
    showInfo("FYI")
    expect(toastMock.info).toHaveBeenCalledWith("FYI", undefined)
  })

  it("showLoading returns the id and forwards to toast.loading", () => {
    const id = showLoading("Saving...")
    expect(id).toBe("loading-id")
    expect(toastMock.loading).toHaveBeenCalledWith("Saving...")
  })

  it("dismissToast forwards the id to toast.dismiss", () => {
    dismissToast("loading-id")
    expect(toastMock.dismiss).toHaveBeenCalledWith("loading-id")
    dismissToast()
    expect(toastMock.dismiss).toHaveBeenCalledWith(undefined)
  })
})
