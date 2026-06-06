import { describe, it, expect } from "vitest"
import { tripGroupStatusLabel } from "../../schemas/trip-group"

describe("tripGroupStatusLabel", () => {
  it("returns Portuguese label for each status", () => {
    expect(tripGroupStatusLabel("draft")).toBe("Rascunho")
    expect(tripGroupStatusLabel("capturing")).toBe("Captando")
    expect(tripGroupStatusLabel("negotiating")).toBe("Em negociação")
    expect(tripGroupStatusLabel("attention")).toBe("Atenção")
    expect(tripGroupStatusLabel("confirmed")).toBe("Confirmada")
    expect(tripGroupStatusLabel("closed")).toBe("Encerrada")
  })

  it("returns undefined for unknown statuses", () => {
    expect(tripGroupStatusLabel("unknown" as never)).toBeUndefined()
  })
})
