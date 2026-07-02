import { describe, it, expect, vi, beforeEach } from "vitest"
import { trackEvent } from "../telemetry"

describe("trackEvent", () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it("emite um log estruturado com type, event e payload", () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {})
    trackEvent({
      name: "template_composed",
      payload: { templateId: "t1", agencyId: "a1", actorId: "u1" },
    })
    expect(info).toHaveBeenCalledOnce()
    const logged = JSON.parse(info.mock.calls[0][0] as string)
    expect(logged).toMatchObject({
      type: "telemetry",
      event: "template_composed",
      templateId: "t1",
      agencyId: "a1",
      actorId: "u1",
    })
  })

  it("serializa valores nulos sem lançar", () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {})
    expect(() =>
      trackEvent({ name: "e", payload: { a: null, c: 1, d: "x" } })
    ).not.toThrow()
    expect(info).toHaveBeenCalledOnce()
  })
})
