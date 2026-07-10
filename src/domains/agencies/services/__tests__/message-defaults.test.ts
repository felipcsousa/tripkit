import { describe, it, expect } from "vitest"
import {
  defaultSuccessMessage,
  defaultClosedMessage,
  defaultDeadlinePassedMessage,
  resolveMessage,
} from "../message-defaults"

describe("defaultSuccessMessage", () => {
  it("includes the agency name", () => {
    expect(defaultSuccessMessage("TripKit Viagens")).toBe(
      "Interesse enviado para TripKit Viagens."
    )
  })

  it('falls back to "a agência" when name is empty or whitespace', () => {
    expect(defaultSuccessMessage("")).toBe("Interesse enviado para a agência.")
    expect(defaultSuccessMessage("   ")).toBe(
      "Interesse enviado para a agência."
    )
  })
})

describe("defaultClosedMessage", () => {
  it("returns the canonical closed message", () => {
    expect(defaultClosedMessage()).toBe(
      "As inscrições para esta viagem foram encerradas."
    )
  })
})

describe("defaultDeadlinePassedMessage", () => {
  it("returns the canonical deadline-passed message", () => {
    expect(defaultDeadlinePassedMessage()).toBe(
      "O prazo para manifestar interesse nesta viagem já passou."
    )
  })
})

describe("resolveMessage", () => {
  it("returns custom non-empty copy", () => {
    expect(
      resolveMessage(
        { success: "Custom", closed: null, deadline_passed: null },
        "success",
        "Agência X"
      )
    ).toBe("Custom")
  })

  it("falls back when custom is null, empty, or whitespace", () => {
    expect(resolveMessage(null, "success", "Agência X")).toBe(
      "Interesse enviado para Agência X."
    )
    expect(
      resolveMessage(
        { success: "", closed: "  ", deadline_passed: null },
        "success",
        "Agência X"
      )
    ).toBe("Interesse enviado para Agência X.")
    expect(
      resolveMessage(
        { success: null, closed: "   ", deadline_passed: null },
        "closed",
        "Agência X"
      )
    ).toBe("As inscrições para esta viagem foram encerradas.")
  })
})

