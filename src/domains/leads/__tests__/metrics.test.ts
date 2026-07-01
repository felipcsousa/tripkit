import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"

import { emitBulkMetric, BULK_METRIC_PREFIX } from "../metrics"

describe("emitBulkMetric", () => {
  let infoSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    infoSpy = vi.spyOn(console, "info").mockImplementation(() => {})
  })

  afterEach(() => {
    infoSpy.mockRestore()
  })

  it("exports the aggregator-expected prefix constant (trailing space included)", () => {
    expect(BULK_METRIC_PREFIX).toBe("[tripkit.metrics.bulk] ")
  })

  it("emits a single console.info call with prefix + JSON.stringify(payload)", () => {
    emitBulkMetric({
      ts: "2026-07-01T13:32:46.460Z",
      count: 9,
      toStatus: "negotiating",
      tripId: "76e9028c-7f2e-4ca6-8878-1204006c67f8",
      agencyId: "1355afd9-36a5-4c6b-87b5-e4d52f550cf7",
    })

    expect(infoSpy).toHaveBeenCalledTimes(1)
    expect(infoSpy.mock.calls[0]).toHaveLength(1)
    const raw = infoSpy.mock.calls[0][0] as string
    expect(raw.startsWith(BULK_METRIC_PREFIX)).toBe(true)
    const payload = JSON.parse(raw.slice(BULK_METRIC_PREFIX.length))
    expect(payload).toEqual({
      ts: "2026-07-01T13:32:46.460Z",
      count: 9,
      toStatus: "negotiating",
      tripId: "76e9028c-7f2e-4ca6-8878-1204006c67f8",
      agencyId: "1355afd9-36a5-4c6b-87b5-e4d52f550cf7",
    })
  })
})
