import { describe, it, expect, vi, beforeEach } from "vitest"

vi.mock("server-only", () => ({}))

import { AgencyRoleError } from "@/domains/_shared/errors"
import { runAction, runActionResult, GENERIC_ACTION_ERROR } from "../run-action"

describe("runAction", () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it("wraps successful data as { ok: true, data }", async () => {
    const result = await runAction("demo", async () => ({ id: "x" }))
    expect(result).toEqual({ ok: true, data: { id: "x" } })
  })

  it("wraps void success as { ok: true, data: undefined }", async () => {
    const result = await runAction("demo", async () => {
      /* no return */
    })
    expect(result).toEqual({ ok: true, data: undefined })
  })

  it("maps AgencyRoleError to { ok: false, error: message }", async () => {
    const result = await runAction("demo", async () => {
      throw new AgencyRoleError("Sem permissão para realizar esta ação.")
    })
    expect(result).toEqual({
      ok: false,
      error: "Sem permissão para realizar esta ação.",
    })
  })

  it("maps unexpected errors to GENERIC_ACTION_ERROR and logs", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {})
    const result = await runAction("demo", async () => {
      throw new Error("db went away")
    })
    expect(result).toEqual({ ok: false, error: GENERIC_ACTION_ERROR })
    expect(spy.mock.calls.flat().join(" ")).toContain("db went away")
  })

  it("prefers AgencyRoleError over mapError", async () => {
    const mapError = vi.fn(() => "from-map")
    const result = await runAction(
      "demo",
      async () => {
        throw new AgencyRoleError("role-msg")
      },
      { mapError },
    )
    expect(result).toEqual({ ok: false, error: "role-msg" })
    expect(mapError).not.toHaveBeenCalled()
  })

  it("uses mapError for non-role failures", async () => {
    const result = await runAction(
      "demo",
      async () => {
        throw new Error("pg boom")
      },
      { mapError: () => "mapped-pg" },
    )
    expect(result).toEqual({ ok: false, error: "mapped-pg" })
  })
})

describe("runActionResult", () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it("passes through { ok: true, data } without double-wrap", async () => {
    const result = await runActionResult("demo", async () => ({
      ok: true as const,
      data: { n: 1 },
    }))
    expect(result).toEqual({ ok: true, data: { n: 1 } })
  })

  it("passes through business { ok: false, error } without treating as throw", async () => {
    const result = await runActionResult("demo", async () => ({
      ok: false as const,
      error: "Dados inválidos.",
    }))
    expect(result).toEqual({ ok: false, error: "Dados inválidos." })
  })

  it("normalizes thrown AgencyRoleError to ActionResult failure", async () => {
    const result = await runActionResult("demo", async () => {
      throw new AgencyRoleError("forbidden-here")
    })
    expect(result).toEqual({ ok: false, error: "forbidden-here" })
  })

  it("normalizes unexpected throws via mapError or generic", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {})
    await expect(
      runActionResult("demo", async () => {
        throw new Error("boom")
      }),
    ).resolves.toEqual({ ok: false, error: GENERIC_ACTION_ERROR })

    await expect(
      runActionResult(
        "demo",
        async () => {
          throw new Error("boom")
        },
        { mapError: () => "custom" },
      ),
    ).resolves.toEqual({ ok: false, error: "custom" })
    spy.mockRestore()
  })
})
