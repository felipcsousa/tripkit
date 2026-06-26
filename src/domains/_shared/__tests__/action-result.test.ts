import { describe, it, expect } from "vitest"
import { isActionError, type ActionResult } from "../action-result"

describe("isActionError", () => {
  it("returns false for non-objects (string, number, null, undefined)", () => {
    expect(isActionError("error msg" as never)).toBe(false)
    expect(isActionError(42 as never)).toBe(false)
    expect(isActionError(null as never)).toBe(false)
    expect(isActionError(undefined as never)).toBe(false)
  })

  it("returns false when the value has no `error` key", () => {
    expect(isActionError({ ok: true } as never)).toBe(false)
    expect(isActionError({ data: "x" } as never)).toBe(false)
  })

  it("returns true for `{ error: '...' }` from runAction", () => {
    expect(isActionError({ error: "Algo deu errado" })).toBe(true)
  })

  it("returns false for `{ ok: true, data: ..., error: ... }` (success branch with stray error key)", () => {
    expect(isActionError({ ok: true, data: 1, error: "should not match" } as never)).toBe(false)
  })

  it("returns true for `{ ok: false, error: '...' }` ActionResult failure branch", () => {
    const r: ActionResult<{ id: string }> = { ok: false, error: "bad input" }
    expect(isActionError(r)).toBe(true)
  })

  it("returns false for `{ ok: true, data: ... }` ActionResult success branch", () => {
    const r: ActionResult<{ id: string }> = { ok: true, data: { id: "x" } }
    expect(isActionError(r)).toBe(false)
  })
})