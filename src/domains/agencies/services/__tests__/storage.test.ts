import { describe, it, expect, vi, beforeEach } from "vitest"

const createClientMock = vi.fn()

vi.mock("server-only", () => ({}))
vi.mock("@/integrations/supabase/server", () => ({
  createClient: () => createClientMock(),
}))

import {
  uploadAgencyLogo,
  deleteAgencyLogo,
  validateLogoFile,
  buildLogoPath,
} from "../storage"

describe("validateLogoFile", () => {
  it("accepts PNG under 500KB", () => {
    const file = new File([new Uint8Array(1000)], "logo.png", {
      type: "image/png",
    })
    expect(validateLogoFile(file)).toEqual({ ok: true })
  })

  it("accepts JPEG under 500KB", () => {
    const file = new File([new Uint8Array(1000)], "logo.jpg", {
      type: "image/jpeg",
    })
    expect(validateLogoFile(file)).toEqual({ ok: true })
  })

  it("accepts WEBP under 500KB", () => {
    const file = new File([new Uint8Array(1000)], "logo.webp", {
      type: "image/webp",
    })
    expect(validateLogoFile(file)).toEqual({ ok: true })
  })

  it("rejects SVG", () => {
    const file = new File([new Uint8Array(1000)], "logo.svg", {
      type: "image/svg+xml",
    })
    expect(validateLogoFile(file)).toEqual({
      ok: false,
      error: "Tipo de arquivo não permitido.",
    })
  })

  it("rejects file over 500KB", () => {
    const oversized = new Uint8Array(524289) // 500KB + 1
    const file = new File([oversized], "logo.png", { type: "image/png" })
    expect(validateLogoFile(file)).toEqual({
      ok: false,
      error: "Arquivo excede 500 KB.",
    })
  })
})

describe("buildLogoPath", () => {
  it("builds path with agencyId and timestamp", () => {
    const path = buildLogoPath("agency-1", "png")
    expect(path).toMatch(/^agency-1\/logo-\d+\.png$/)
  })
})

describe("uploadAgencyLogo", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("returns url and storagePath on success", async () => {
    const uploadMock = vi.fn().mockResolvedValue({ data: { path: "agency-1/logo-x.png" }, error: null })
    const getPublicUrlMock = vi.fn().mockReturnValue({
      data: { publicUrl: "https://example.supabase.co/storage/v1/object/public/agency-logos/agency-1/logo-x.png" },
    })

    createClientMock.mockReturnValue({
      storage: {
        from: () => ({
          upload: uploadMock,
          getPublicUrl: getPublicUrlMock,
        }),
      },
    })

    const file = new File([new Uint8Array(1000)], "logo.png", {
      type: "image/png",
    })

    const result = await uploadAgencyLogo("agency-1", file)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.url).toBe("https://example.supabase.co/storage/v1/object/public/agency-logos/agency-1/logo-x.png")
      expect(result.storagePath).toMatch(/^agency-1\/logo-\d+\.png$/)
    }
  })

  it("returns validation error for SVG without calling supabase", async () => {
    const file = new File([new Uint8Array(1000)], "logo.svg", {
      type: "image/svg+xml",
    })

    const result = await uploadAgencyLogo("agency-1", file)
    expect(result.ok).toBe(false)
    expect(createClientMock).not.toHaveBeenCalled()
  })
})

describe("deleteAgencyLogo", () => {
  it("deletes by storage path", async () => {
    const removeMock = vi.fn().mockResolvedValue({ data: null, error: null })

    createClientMock.mockReturnValue({
      storage: {
        from: () => ({
          remove: removeMock,
        }),
      },
    })

    const result = await deleteAgencyLogo("agency-1/logo-x.png")
    expect(result).toEqual({ ok: true })
    expect(removeMock).toHaveBeenCalledWith(["agency-1/logo-x.png"])
  })
})
