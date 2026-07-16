import { describe, it, expect } from "vitest"
import {
  TRAVELERS_DIRECTORY_COLUMNS,
  TRAVELERS_DIRECTORY_GRID,
} from "../travelers-directory-columns"

// Truth-in-labeling regression: directory columns must not present
// submissionsCount as bare "Viagens" / "Última viagem". The count column
// shows *submitted interest records* (one per trip_submission row), so
// its user-facing label is "Inscrições". Unique trip groups derived
// from those records are surfaced separately on the 360 panel as
// "Viagens de interesse". The list-row key stays "trips" so the grid
// template / sort keys remain stable.
describe("TRAVELERS_DIRECTORY_COLUMNS", () => {
  it("labels the count column as 'Inscrições' (key remains 'trips')", () => {
    const trips = TRAVELERS_DIRECTORY_COLUMNS.find((c) => c.key === "trips")
    expect(trips).toEqual({ key: "trips", label: "Inscrições", align: "right" })
  })

  it("labels the last-activity column as 'Última atividade' (key remains 'last')", () => {
    const last = TRAVELERS_DIRECTORY_COLUMNS.find((c) => c.key === "last")
    expect(last).toEqual({ key: "last", label: "Última atividade", align: "right" })
  })

  it("keeps the canonical five-column shape so the grid layout is preserved", () => {
    expect(TRAVELERS_DIRECTORY_COLUMNS).toEqual([
      { key: "name", label: "Cliente" },
      { key: "email", label: "Email" },
      { key: "trips", label: "Inscrições", align: "right" },
      { key: "last", label: "Última atividade", align: "right" },
      { key: "status", label: "Status" },
    ])
  })

  it("does not regress to bare 'Viagens' / 'Última viagem' / 'Interesses' labels", () => {
    // Spec: never present submissionsCount as bare 'Viagens' or
    // unqualified 'Interesses' (interest is reserved for trip-group
    // counts; submission records are 'Inscrições').
    const labels = TRAVELERS_DIRECTORY_COLUMNS.map((c) => c.label)
    expect(labels).not.toContain("Viagens")
    expect(labels).not.toContain("Última viagem")
    expect(labels).not.toContain("Interesses")
  })
})

describe("TRAVELERS_DIRECTORY_GRID", () => {
  it("preserves the locked five-column grid template", () => {
    expect(TRAVELERS_DIRECTORY_GRID).toBe(
      "grid-cols-[1.5fr_1.4fr_auto_auto_auto]"
    )
  })
})
