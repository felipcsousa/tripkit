import { describe, it, expect, vi, beforeEach } from "vitest"

const requireContextMock = vi.fn()
const uploadLogoMock = vi.fn()
const deleteLogoMock = vi.fn()
const updateBrandingMock = vi.fn()

vi.mock("server-only", () => ({}))
vi.mock("@/integrations/supabase/server", () => ({
  createClient: vi.fn(),
}))
vi.mock("@/domains/_shared/errors", () => ({
  AgencyRoleError: class extends Error {
    constructor() {
      super("Sem permissão para editar a identidade visual.")
      this.name = "AgencyRoleError"
    }
  },
}))
vi.mock("@/domains/_shared/current-agency", () => ({
  requireAgencyContext: () => requireContextMock(),
}))
vi.mock("../services/storage", () => ({
  uploadAgencyLogo: (...args: unknown[]) => uploadLogoMock(...args),
  deleteAgencyLogo: (...args: unknown[]) => deleteLogoMock(...args),
}))
vi.mock("../repositories/agencies", () => ({
  updateAgencyPublicBranding: (...args: unknown[]) => updateBrandingMock(...args),
  selectAgencyBranding: vi.fn(),
}))

import { publishAgencyBrandingAction } from "../actions"
import { AgencyRoleError } from "@/domains/_shared/errors"

const baseBranding = {
  logo: null as null | { value: string; storagePath: string | null },
  accent: { bg: "#FFCC24", fg: "#1A1A1A" },
  copy: null as null,
}

describe("publishAgencyBrandingAction", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    requireContextMock.mockResolvedValue({ agencyId: "agency-1", userId: "u-1", role: "owner" })
    updateBrandingMock.mockResolvedValue(undefined)
    deleteLogoMock.mockResolvedValue({ ok: true })
  })

  it("publishes with file: uploads then updates DB and returns branding with new logo", async () => {
    uploadLogoMock.mockResolvedValue({
      ok: true,
      url: "https://example.com/new-logo.png",
      storagePath: "agency-1/logo-new.png",
    })

    const formData = new FormData()
    formData.append(
      "file",
      new File([new Uint8Array(100)], "new.png", { type: "image/png" })
    )

    const result = await publishAgencyBrandingAction(
      {
        branding: {
          ...baseBranding,
          logo: {
            value: "https://example.com/old.png",
            storagePath: "agency-1/logo-old.png",
          },
        },
      },
      formData
    )

    expect(uploadLogoMock).toHaveBeenCalledWith("agency-1", expect.any(File))
    expect(updateBrandingMock).toHaveBeenCalledWith(
      "agency-1",
      expect.objectContaining({
        logo: {
          value: "https://example.com/new-logo.png",
          storagePath: "agency-1/logo-new.png",
        },
      })
    )
    expect(result).toMatchObject({
      ok: true,
      branding: {
        logo: {
          value: "https://example.com/new-logo.png",
          storagePath: "agency-1/logo-new.png",
        },
      },
    })
    expect(deleteLogoMock).toHaveBeenCalledWith("agency-1/logo-old.png")
  })

  it("does not update DB when upload fails", async () => {
    uploadLogoMock.mockResolvedValue({
      ok: false,
      error: "Não foi possível enviar o arquivo. Tente novamente.",
    })

    const formData = new FormData()
    formData.append(
      "file",
      new File([new Uint8Array(100)], "bad.png", { type: "image/png" })
    )

    const result = await publishAgencyBrandingAction(
      { branding: baseBranding },
      formData
    )

    expect(updateBrandingMock).not.toHaveBeenCalled()
    expect(result).toEqual({
      error: "Não foi possível enviar o logo. Nada foi publicado.",
    })
  })

  it("returns uploadedLogo when DB fails after successful upload", async () => {
    uploadLogoMock.mockResolvedValue({
      ok: true,
      url: "https://example.com/new-logo.png",
      storagePath: "agency-1/logo-new.png",
    })
    updateBrandingMock.mockRejectedValue(new Error("db down"))

    const formData = new FormData()
    formData.append(
      "file",
      new File([new Uint8Array(100)], "new.png", { type: "image/png" })
    )

    const result = await publishAgencyBrandingAction(
      { branding: baseBranding },
      formData
    )

    expect(result).toEqual({
      error:
        "O logo foi enviado, mas a publicação falhou. Tente Salvar de novo.",
      uploadedLogo: {
        value: "https://example.com/new-logo.png",
        storagePath: "agency-1/logo-new.png",
      },
    })
  })

  it("removeLogo true sets logo null and deletes old path after success", async () => {
    const result = await publishAgencyBrandingAction({
      branding: {
        ...baseBranding,
        logo: {
          value: "https://example.com/old.png",
          storagePath: "agency-1/logo-old.png",
        },
      },
      removeLogo: true,
    })

    expect(uploadLogoMock).not.toHaveBeenCalled()
    expect(updateBrandingMock).toHaveBeenCalledWith(
      "agency-1",
      expect.objectContaining({ logo: null })
    )
    expect(deleteLogoMock).toHaveBeenCalledWith("agency-1/logo-old.png")
    expect(result).toMatchObject({
      ok: true,
      branding: { logo: null },
    })
  })

  it("with no file only updates DB", async () => {
    const result = await publishAgencyBrandingAction({
      branding: {
        ...baseBranding,
        logo: {
          value: "https://example.com/keep.png",
          storagePath: "agency-1/logo-keep.png",
        },
      },
    })

    expect(uploadLogoMock).not.toHaveBeenCalled()
    expect(deleteLogoMock).not.toHaveBeenCalled()
    expect(updateBrandingMock).toHaveBeenCalledWith(
      "agency-1",
      expect.objectContaining({
        logo: {
          value: "https://example.com/keep.png",
          storagePath: "agency-1/logo-keep.png",
        },
      })
    )
    expect(result).toMatchObject({
      ok: true,
      branding: {
        logo: {
          value: "https://example.com/keep.png",
          storagePath: "agency-1/logo-keep.png",
        },
      },
    })
  })

  it("normalizes whitespace success copy to null before update", async () => {
    const result = await publishAgencyBrandingAction({
      branding: {
        ...baseBranding,
        logo: null,
        copy: {
          success: "  ",
          closed: "",
          deadline_passed: "ok",
        },
      },
    })

    expect(updateBrandingMock).toHaveBeenCalledWith(
      "agency-1",
      expect.objectContaining({
        copy: {
          success: null,
          closed: null,
          deadline_passed: "ok",
        },
      })
    )
    expect(result).toMatchObject({
      ok: true,
      branding: {
        copy: {
          success: null,
          closed: null,
          deadline_passed: "ok",
        },
      },
    })
  })

  it("returns permission error when admin role is denied", async () => {
    requireContextMock.mockRejectedValue(new AgencyRoleError())

    const result = await publishAgencyBrandingAction({ branding: baseBranding })

    expect(result).toEqual({
      error: "Sem permissão para editar a identidade visual.",
    })
  })

  it("does not delete foreign-prefix old logo paths", async () => {
    await publishAgencyBrandingAction({
      branding: {
        ...baseBranding,
        logo: {
          value: "https://example.com/x.png",
          storagePath: "other-agency/logo.png",
        },
      },
      removeLogo: true,
    })

    expect(updateBrandingMock).toHaveBeenCalled()
    expect(deleteLogoMock).not.toHaveBeenCalled()
  })
})
