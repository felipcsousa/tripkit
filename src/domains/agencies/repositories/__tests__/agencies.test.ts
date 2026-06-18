import { describe, it, expect, vi, beforeEach } from "vitest"

const createClientMock = vi.fn()

vi.mock("server-only", () => ({}))
vi.mock("@/integrations/supabase/server", () => ({
  createClient: () => createClientMock(),
}))

import {
  selectAgencyBranding,
  updateAgencyPublicBranding,
} from "../agencies"

describe("agencies repository", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe("selectAgencyBranding", () => {
    it("returns row when agency exists", async () => {
      createClientMock.mockReturnValue({
        from: () => ({
          select: () => ({
            eq: () => ({
              maybeSingle: () =>
                Promise.resolve({
                  data: {
                    id: "agency-1",
                    public_branding: {
                      accent: { bg: "#FFCC24", fg: "#1A1A1A" },
                    },
                  },
                }),
            }),
          }),
        }),
      })

      const result = await selectAgencyBranding("agency-1")
      expect(result).toEqual({
        id: "agency-1",
        public_branding: {
          accent: { bg: "#FFCC24", fg: "#1A1A1A" },
        },
      })
    })

    it("returns null when row does not exist", async () => {
      createClientMock.mockReturnValue({
        from: () => ({
          select: () => ({
            eq: () => ({
              maybeSingle: () => Promise.resolve({ data: null }),
            }),
          }),
        }),
      })

      const result = await selectAgencyBranding("missing")
      expect(result).toBeNull()
    })
  })

  describe("updateAgencyPublicBranding", () => {
    it("updates public_branding for given agency", async () => {
      const updateChain = {
        eq: vi.fn().mockReturnThis(),
      }
      const fromMock = vi.fn().mockReturnValue({
        update: vi.fn().mockReturnValue(updateChain),
      })
      createClientMock.mockReturnValue({ from: fromMock })

      await updateAgencyPublicBranding("agency-1", {
        logo: null,
        accent: { bg: "#FFCC24", fg: "#1A1A1A" },
        copy: null,
      })

      expect(fromMock).toHaveBeenCalledWith("agencies")
      expect(updateChain.eq).toHaveBeenCalledWith("id", "agency-1")
    })
  })
})
