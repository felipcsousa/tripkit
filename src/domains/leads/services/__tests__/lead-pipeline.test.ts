import { describe, it, expect } from "vitest"
import { LEAD_STAGES, getStage, statusLabel, LEAD_STAGE_KEYS } from "../lead-pipeline"

describe("LEAD_STAGES", () => {
  it("contains exactly 5 stages in order", () => {
    expect(LEAD_STAGES).toHaveLength(5)
    expect(LEAD_STAGES.map((s) => s.key)).toEqual([
      "new", "contacted", "negotiating", "won", "lost",
    ])
  })

  it("marks won and lost as terminal with correct flags", () => {
    expect(getStage("won")?.isTerminal).toBe(true)
    expect(getStage("won")?.isWon).toBe(true)
    expect(getStage("won")?.isLost).toBe(false)
    expect(getStage("lost")?.isTerminal).toBe(true)
    expect(getStage("lost")?.isWon).toBe(false)
    expect(getStage("lost")?.isLost).toBe(true)
  })

  it("non-terminal stages have all flags false", () => {
    for (const key of ["new", "contacted", "negotiating"] as const) {
      const s = getStage(key)
      expect(s?.isTerminal).toBe(false)
      expect(s?.isWon).toBe(false)
      expect(s?.isLost).toBe(false)
    }
  })

  it("LEAD_STAGE_KEYS is a non-empty tuple", () => {
    expect(LEAD_STAGE_KEYS.length).toBeGreaterThan(0)
    expect(LEAD_STAGE_KEYS[0]).toBe("new")
  })
})

describe("getStage", () => {
  it("returns the stage for a known key", () => {
    expect(getStage("new")?.label).toBe("Novo")
  })

  it("returns undefined for an unknown key", () => {
    expect(getStage("garbage")).toBeUndefined()
  })
})

describe("statusLabel", () => {
  it("returns Portuguese label for known stages", () => {
    expect(statusLabel("new")).toBe("Novo")
    expect(statusLabel("contacted")).toBe("Contactado")
    expect(statusLabel("negotiating")).toBe("Em negociação")
    expect(statusLabel("won")).toBe("Fechado")
    expect(statusLabel("lost")).toBe("Perdido")
  })

  it("returns the key for unknown stages (defensive)", () => {
    expect(statusLabel("unknown_key")).toBe("unknown_key")
  })
})
