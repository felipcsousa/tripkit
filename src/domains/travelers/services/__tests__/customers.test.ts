import { describe, it, expect, vi, beforeEach } from "vitest"

vi.mock("../../repositories/customer-directory", () => ({
  selectCustomersPageByAgency: vi.fn(),
  selectTravelerAggregatesByAgency: vi.fn(),
  getCustomerCountByAgency: vi.fn(),
  selectCustomerDetailById: vi.fn(),
  selectTravelerDisplayNameById: vi.fn(),
}))

import {
  selectCustomersPageByAgency,
  selectTravelerAggregatesByAgency,
  getCustomerCountByAgency,
  selectCustomerDetailById,
  selectTravelerDisplayNameById,
} from "../../repositories/customer-directory"
import {
  mergeCustomerRowsToViews,
  loadCustomersDirectory,
  loadCustomerDetail,
  getTravelerDisplayName,
} from "../customers"

const baseRow = {
  id: "11111111-1111-4111-8111-111111111111",
  agency_id: "a-1",
  full_name: "Maria",
  email: "maria@example.com",
  phone: "",
  created_at: "2026-06-01T00:00:00.000Z",
  updated_at: "2026-06-10T00:00:00.000Z",
}

const baseAgg = {
  traveler_id: "11111111-1111-4111-8111-111111111111",
  submissions_count: 2,
  won_count: 1,
  paid_revenue_cents: 500,
  last_activity_at: "2026-06-10T00:00:00.000Z",
}

beforeEach(() => vi.clearAllMocks())

describe("mergeCustomerRowsToViews", () => {
  it("joins base rows with aggregates and returns CustomerViews", () => {
    const out = mergeCustomerRowsToViews([baseRow], { [baseRow.id]: baseAgg })
    expect(out).toHaveLength(1)
    expect(out[0]?.submissionsCount).toBe(2)
    expect(out[0]?.lifetimeRevenueCents).toBe(500)
    expect(out[0]?.wonCount).toBe(1)
    expect(out[0]?.lastActivityAt).toBe("2026-06-10T00:00:00.000Z")
    expect(out[0]?.status).toBeDefined()
  })

  it("returns empty array when both inputs are empty", () => {
    expect(mergeCustomerRowsToViews([], {})).toEqual([])
  })

  it("treats missing aggregate as zero metrics", () => {
    const out = mergeCustomerRowsToViews([baseRow], {})
    expect(out[0]?.submissionsCount).toBe(0)
    expect(out[0]?.wonCount).toBe(0)
    expect(out[0]?.lifetimeRevenueCents).toBe(0)
    expect(out[0]?.lastActivityAt).toBeNull()
  })
})

describe("loadCustomersDirectory", () => {
  it("calls repository functions in parallel and returns combined result", async () => {
    vi.mocked(selectCustomersPageByAgency).mockResolvedValueOnce([baseRow])
    vi.mocked(selectTravelerAggregatesByAgency).mockResolvedValueOnce({ [baseRow.id]: baseAgg })
    vi.mocked(getCustomerCountByAgency).mockResolvedValueOnce(1)

    const out = await loadCustomersDirectory({ agencyId: "a-1" })
    expect(out.rows).toHaveLength(1)
    expect(out.totalCount).toBe(1)
    expect(out.nextOffset).toBeNull()
    expect(out.rows[0]?.fullName).toBe("Maria")
  })

  it("returns nextOffset = offset + rows.length when more rows remain", async () => {
    vi.mocked(selectCustomersPageByAgency).mockResolvedValueOnce([baseRow])
    vi.mocked(selectTravelerAggregatesByAgency).mockResolvedValueOnce({ [baseRow.id]: baseAgg })
    vi.mocked(getCustomerCountByAgency).mockResolvedValueOnce(50)

    const out = await loadCustomersDirectory({
      agencyId: "a-1",
      options: { offset: 0, pageSize: 25 },
    })
    expect(out.nextOffset).toBe(1)
  })

  it("returns nextOffset null when full page equals totalCount (boundary, exact full page)", async () => {
    vi.mocked(selectCustomersPageByAgency).mockResolvedValueOnce([baseRow])
    vi.mocked(selectTravelerAggregatesByAgency).mockResolvedValueOnce({ [baseRow.id]: baseAgg })
    vi.mocked(getCustomerCountByAgency).mockResolvedValueOnce(1)

    const out = await loadCustomersDirectory({ agencyId: "a-1" })
    expect(out.totalCount).toBe(1)
    expect(out.nextOffset).toBeNull()
  })

  it("returns nextOffset null when final partial page fills remaining rows", async () => {
    vi.mocked(selectCustomersPageByAgency).mockResolvedValueOnce([baseRow])
    vi.mocked(selectTravelerAggregatesByAgency).mockResolvedValueOnce({})
    vi.mocked(getCustomerCountByAgency).mockResolvedValueOnce(26)

    const out = await loadCustomersDirectory({
      agencyId: "a-1",
      options: { offset: 25, pageSize: 25 },
    })
    expect(out.nextOffset).toBeNull()
  })

  it("returns nextOffset null when total is zero", async () => {
    vi.mocked(selectCustomersPageByAgency).mockResolvedValueOnce([])
    vi.mocked(selectTravelerAggregatesByAgency).mockResolvedValueOnce({})
    vi.mocked(getCustomerCountByAgency).mockResolvedValueOnce(0)

    const out = await loadCustomersDirectory({ agencyId: "a-1" })
    expect(out.rows).toHaveLength(0)
    expect(out.nextOffset).toBeNull()
  })

  it("uses the input offset when computing nextOffset", async () => {
    vi.mocked(selectCustomersPageByAgency).mockResolvedValueOnce([baseRow])
    vi.mocked(selectTravelerAggregatesByAgency).mockResolvedValueOnce({})
    vi.mocked(getCustomerCountByAgency).mockResolvedValueOnce(50)

    const out = await loadCustomersDirectory({
      agencyId: "a-1",
      options: { offset: 25, pageSize: 25 },
    })
    expect(out.nextOffset).toBe(26)
  })
})

describe("loadCustomerDetail", () => {
  it("returns a detail view with only the customer field", async () => {
    vi.mocked(selectCustomerDetailById).mockResolvedValueOnce(baseRow)
    vi.mocked(selectTravelerAggregatesByAgency).mockResolvedValueOnce({ [baseRow.id]: baseAgg })
    const out = await loadCustomerDetail(baseRow.id, "a-1")
    expect(out?.customer.id).toBe(baseRow.id)
    expect(out?.customer.lifetimeRevenueCents).toBe(500)
  })

  it("returns null when traveler not found", async () => {
    vi.mocked(selectCustomerDetailById).mockResolvedValueOnce(null)
    const out = await loadCustomerDetail("missing", "a-1")
    expect(out).toBeNull()
  })
})

describe("getTravelerDisplayName", () => {
  it("uses the narrow display-name lookup with the agency scope", async () => {
    vi.mocked(selectTravelerDisplayNameById).mockResolvedValueOnce("Maria")

    await expect(getTravelerDisplayName("a-1", baseRow.id)).resolves.toBe("Maria")
    expect(selectTravelerDisplayNameById).toHaveBeenCalledWith(baseRow.id, "a-1")
    expect(selectCustomerDetailById).not.toHaveBeenCalled()
  })

  it("returns null when the traveler is not found", async () => {
    vi.mocked(selectTravelerDisplayNameById).mockResolvedValueOnce(null)

    await expect(getTravelerDisplayName("a-1", "missing")).resolves.toBeNull()
  })
})
