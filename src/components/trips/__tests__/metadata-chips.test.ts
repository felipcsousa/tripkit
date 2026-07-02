import { describe, expect, it } from "vitest"
import { CONTACT_METHOD_VALUES, LOSS_REASON_VALUES } from "@/domains/leads"
import { formatMetadataChips } from "../metadata-chips"

const SETS = {
  contactMethods: new Set<string>(CONTACT_METHOD_VALUES),
  lossReasons: new Set<string>(LOSS_REASON_VALUES),
}

describe("formatMetadataChips", () => {
  it("renders won closed value without booking confirmation status", () => {
    const chips = formatMetadataChips({ closed_value_cents: 120000 }, SETS)

    expect(chips).toHaveLength(1)
    expect(chips[0]).toMatch(/^R\$ /)
    expect(chips.join(" ")).not.toMatch(/sem reserva|reserva confirmada/i)
  })

  it("keeps won notes as a separate chip", () => {
    expect(
      formatMetadataChips({ closed_value_cents: 120000, notes: "Cliente pediu janela" }, SETS)
    ).toEqual([expect.stringMatching(/^R\$ /), "Cliente pediu janela"])
  })
})
