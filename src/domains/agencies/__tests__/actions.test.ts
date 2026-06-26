import { describe, it, expect, vi, beforeEach } from "vitest"

const createClientMock = vi.fn()
const requireAdminMock = vi.fn()
const requireContextMock = vi.fn()
const getCurrentAgencyIdMock = vi.fn()
const uploadLogoMock = vi.fn()
const deleteLogoMock = vi.fn()

vi.mock("server-only", () => ({}))
vi.mock("@/integrations/supabase/server", () => ({
  createClient: () => createClientMock(),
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
  requireAgencyAdminRole: () => requireAdminMock(),
  requireAgencyContext: () => requireContextMock(),
  getCurrentAgencyId: () => getCurrentAgencyIdMock(),
  AgencyRoleError: class extends Error {
    constructor() {
      super("Sem permissão para editar a identidade visual.")
      this.name = "AgencyRoleError"
    }
  },
}))
vi.mock("../services/storage", () => ({
  uploadAgencyLogo: (...args: unknown[]) => uploadLogoMock(...args),
  deleteAgencyLogo: (...args: unknown[]) => deleteLogoMock(...args),
}))

import {
  updateAgencyBrandingAction,
  uploadAgencyLogoAction,
  removeAgencyLogoAction,
} from "../actions"
import { AgencyRoleError } from "@/domains/_shared/errors"

describe("updateAgencyBrandingAction", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    requireAdminMock.mockResolvedValue("agency-1")
  })

  it("returns ok:true when valid branding is saved", async () => {
    const updateChain = {
      eq: vi.fn().mockResolvedValue({ error: null }),
    }
    const fromMock = vi.fn().mockReturnValue({
      update: vi.fn().mockReturnValue(updateChain),
    })
    createClientMock.mockReturnValue({ from: fromMock })

    const result = await updateAgencyBrandingAction({
      logo: null,
      accent: { bg: "#FFCC24", fg: "#1A1A1A" },
      copy: null,
    })

    expect(result).toEqual({ ok: true })
  })

  it("returns localized error when user lacks permission", async () => {
    requireAdminMock.mockRejectedValue(new AgencyRoleError())

    const result = await updateAgencyBrandingAction({
      logo: null,
      accent: null,
      copy: null,
    })

    expect(result).toEqual({
      error: "Sem permissão para editar a identidade visual.",
    })
  })

  it("returns localized error when branding is invalid", async () => {
    const result = await updateAgencyBrandingAction({
      logo: null,
      accent: { bg: "not-a-hex", fg: "#000000" },
      copy: null,
    })

    expect("error" in result).toBe(true)
    if ("error" in result) {
      expect(result.error).toBe("Dados inválidos.")
    }
  })
})

describe("uploadAgencyLogoAction", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    requireAdminMock.mockResolvedValue("agency-1")
  })

  it("delegates to uploadAgencyLogo service", async () => {
    uploadLogoMock.mockResolvedValue({
      ok: true,
      url: "https://example.com/l.png",
      storagePath: "agency-1/l.png",
    })

    const formData = new FormData()
    formData.append(
      "file",
      new File([new Uint8Array(100)], "l.png", { type: "image/png" })
    )

    const result = await uploadAgencyLogoAction(formData)

    expect(result).toEqual({
      ok: true,
      url: "https://example.com/l.png",
      storagePath: "agency-1/l.png",
    })
  })
})

describe("removeAgencyLogoAction", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    // removeAgencyLogoAction calls requireAgencyContext (admin/owner only),
    // not the older requireAgencyAdminRole shim.
    requireContextMock.mockResolvedValue({
      userId: "user-1",
      agencyId: "agency-1",
      role: "owner",
    })
  })

  it("delegates to deleteAgencyLogo service", async () => {
    deleteLogoMock.mockResolvedValue({ ok: true })

    const result = await removeAgencyLogoAction({
      storagePath: "agency-1/l.png",
    })

    expect(result).toEqual({ ok: true })
  })

  it("returns localized error when storagePath is missing", async () => {
    const result = await removeAgencyLogoAction({
      storagePath: "",
    })

    expect("error" in result).toBe(true)
    if ("error" in result) {
      expect(result.error).toBe("Caminho do logo ausente.")
    }
  })
})
