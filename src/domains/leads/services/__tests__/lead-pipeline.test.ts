import { describe, it, expect } from "vitest"
import {
  LEAD_STAGES,
  getStage,
  isRevenueStatus,
  statusLabel,
  LEAD_STAGE_KEYS,
  lossReasonLabel,
  contactMethodLabel,
} from "../lead-pipeline"
import { STATUS_EXTRAS } from "../../schemas/status-extras"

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
    expect(statusLabel("won")).toBe("Ganho")
    expect(statusLabel("lost")).toBe("Perdido")
  })

  it("returns the key for unknown stages (defensive)", () => {
    expect(statusLabel("unknown_key")).toBe("unknown_key")
  })
})

describe("lead semantic status helpers", () => {
  it("treats won as the only revenue status today", () => {
    expect(isRevenueStatus("won")).toBe(true)
    expect(isRevenueStatus("new")).toBe(false)
    expect(isRevenueStatus("contacted")).toBe(false)
    expect(isRevenueStatus("negotiating")).toBe(false)
    expect(isRevenueStatus("lost")).toBe(false)
  })

  it("returns false for an unknown status (m6 default lock)", () => {
    // Locks the `false` default so a future change to the predicate
    // can't silently widen revenue-exit guards to arbitrary input.
    expect(isRevenueStatus("unknown")).toBe(false)
    expect(isRevenueStatus("")).toBe(false)
    expect(isRevenueStatus("WON")).toBe(false)
  })
})

describe("STATUS_EXTRAS", () => {
  it("new accepts empty object only", () => {
    expect(STATUS_EXTRAS.new.safeParse({}).success).toBe(true)
    expect(STATUS_EXTRAS.new.safeParse({ foo: "bar" }).success).toBe(false)
  })

  it("contacted accepts contact_method enum and notes", () => {
    expect(STATUS_EXTRAS.contacted.safeParse({ contact_method: "whatsapp" }).success).toBe(true)
    expect(STATUS_EXTRAS.contacted.safeParse({ contact_method: "fax" }).success).toBe(false)
  })

  it("contacted notes is bounded by .max(2000)", () => {
    const long = "a".repeat(2001)
    expect(STATUS_EXTRAS.contacted.safeParse({ notes: long }).success).toBe(false)
  })

  it("negotiating accepts quoted_value_cents and notes", () => {
    expect(STATUS_EXTRAS.negotiating.safeParse({ quoted_value_cents: 100 }).success).toBe(true)
    expect(STATUS_EXTRAS.negotiating.safeParse({ quoted_value_cents: -1 }).success).toBe(false)
  })

  it("won requires closed_value_cents and rejects booking_confirmed", () => {
    expect(STATUS_EXTRAS.won.safeParse({ closed_value_cents: 100 }).success).toBe(true)
    expect(STATUS_EXTRAS.won.safeParse({ closed_value_cents: 100, notes: "Fechado" }).success).toBe(true)
    expect(STATUS_EXTRAS.won.safeParse({ closed_value_cents: 100, booking_confirmed: true }).success).toBe(false)
    expect(STATUS_EXTRAS.won.safeParse({ closed_value_cents: 0 }).success).toBe(false)
    expect(STATUS_EXTRAS.won.safeParse({ closed_value_cents: -1 }).success).toBe(false)
    expect(STATUS_EXTRAS.won.safeParse({ booking_confirmed: true }).success).toBe(false)
  })

  it("lost REQUIRES loss_reason", () => {
    expect(STATUS_EXTRAS.lost.safeParse({ loss_reason: "price" }).success).toBe(true)
    expect(STATUS_EXTRAS.lost.safeParse({ loss_reason: "unknown" }).success).toBe(false)
    expect(STATUS_EXTRAS.lost.safeParse({ notes: "x" }).success).toBe(false)
  })

  it("rejects unknown keys via .strict()", () => {
    expect(STATUS_EXTRAS.won.safeParse({ closed_value_cents: 100, sneaky: true }).success).toBe(false)
  })
})

describe("lossReasonLabel", () => {
  it("maps every enum value to PT-BR", () => {
    expect(lossReasonLabel("price")).toBe("Preço")
    expect(lossReasonLabel("date")).toBe("Data")
    expect(lossReasonLabel("competitor")).toBe("Concorrente")
    expect(lossReasonLabel("no_response")).toBe("Sem resposta")
    expect(lossReasonLabel("other")).toBe("Outro")
  })
})

describe("contactMethodLabel", () => {
  it("maps every enum value to PT-BR", () => {
    expect(contactMethodLabel("whatsapp")).toBe("WhatsApp")
    expect(contactMethodLabel("phone")).toBe("Telefone")
    expect(contactMethodLabel("email")).toBe("E-mail")
    expect(contactMethodLabel("in_person")).toBe("Pessoalmente")
  })
})
