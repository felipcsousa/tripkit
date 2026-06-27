// @vitest-environment node

import { describe, it, expect, vi, afterEach } from "vitest"

const getCurrentAgencyIdMock = vi.fn()
const loadCustomersDirectoryMock = vi.fn()

vi.mock("@/domains/_shared/current-agency", () => ({
  getCurrentAgencyId: (...args: unknown[]) => getCurrentAgencyIdMock(...args),
}))
vi.mock("@/domains/travelers/services/customers", () => ({
  loadCustomersDirectory: (...args: unknown[]) => loadCustomersDirectoryMock(...args),
}))

import { GET } from "../route"

afterEach(() => {
  vi.clearAllMocks()
})

describe("GET /api/travelers", () => {
  it("returns 401 when no agency is in scope", async () => {
    getCurrentAgencyIdMock.mockResolvedValueOnce(null)
    const res = await GET(new Request("http://localhost/api/travelers"))
    expect(res.status).toBe(401)
  })

  it("returns the directory result for valid params", async () => {
    getCurrentAgencyIdMock.mockResolvedValueOnce("a-1")
    loadCustomersDirectoryMock.mockResolvedValueOnce({
      rows: [],
      totalCount: 0,
      nextOffset: null,
    })
    const res = await GET(new Request("http://localhost/api/travelers"))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.totalCount).toBe(0)
  })

  it("parses offset, search, and pageSize from query string", async () => {
    getCurrentAgencyIdMock.mockResolvedValueOnce("a-1")
    loadCustomersDirectoryMock.mockResolvedValueOnce({
      rows: [],
      totalCount: 0,
      nextOffset: 25,
    })
    const res = await GET(
      new Request("http://localhost/api/travelers?search=maria&offset=25&pageSize=10"),
    )
    expect(res.status).toBe(200)
    expect(loadCustomersDirectoryMock).toHaveBeenCalledWith({
      agencyId: "a-1",
      options: expect.objectContaining({
        search: "maria",
        offset: 25,
        pageSize: 10,
      }),
    })
  })

  it("returns 400 when page options are invalid", async () => {
    getCurrentAgencyIdMock.mockResolvedValueOnce("a-1")
    const res = await GET(new Request("http://localhost/api/travelers?pageSize=9999"))
    expect(res.status).toBe(400)
  })
})
