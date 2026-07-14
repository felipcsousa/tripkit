// @vitest-environment node
import { describe, it, expect, vi, afterEach } from "vitest"
import {
  brandingPayloadForPublish,
  fileFromLogoDraft,
  isRemoveLogoDraft,
  resolvePreviewLogo,
  revokeFileDraft,
  type LogoDraft,
} from "../logo-draft"
import type { PublicBranding } from "@/domains/agencies"

const published: PublicBranding = {
  logo: {
    value: "https://cdn.example/old.png",
    storagePath: "agency-1/old.png",
  },
  accent: null,
  copy: null,
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe("resolvePreviewLogo", () => {
  it("returns null when removed", () => {
    expect(
      resolvePreviewLogo(published, { kind: "removed" })
    ).toBeNull()
  })

  it("returns blob logo for file draft", () => {
    const file = new File(["x"], "a.png", { type: "image/png" })
    const draft: LogoDraft = {
      kind: "file",
      file,
      previewUrl: "blob:preview",
    }
    expect(resolvePreviewLogo(published, draft)).toEqual({
      value: "blob:preview",
      storagePath: null,
    })
  })

  it("returns published logo when unchanged", () => {
    expect(resolvePreviewLogo(published, { kind: "unchanged" })).toEqual(
      published.logo
    )
  })

  it("returns null when unchanged and branding has no logo", () => {
    const noLogoBranding: PublicBranding = { ...published, logo: null }
    expect(resolvePreviewLogo(noLogoBranding, { kind: "unchanged" })).toBeNull()
  })

  it("returns pending uploaded logo for uploaded-pending-db draft", () => {
    const pending = {
      value: "https://cdn.example/new.png",
      storagePath: "agency-1/new.png",
    }
    expect(
      resolvePreviewLogo(published, { kind: "uploaded-pending-db", logo: pending })
    ).toEqual(pending)
  })
})

describe("brandingPayloadForPublish", () => {
  it("keeps published logo on remove so action can delete old path", () => {
    const payload = brandingPayloadForPublish(published, { kind: "removed" })
    expect(payload.logo).toEqual(published.logo)
    expect(isRemoveLogoDraft({ kind: "removed" })).toBe(true)
  })

  it("uses pending uploaded logo on retry", () => {
    const pending = {
      value: "https://cdn.example/new.png",
      storagePath: "agency-1/new.png",
    }
    const payload = brandingPayloadForPublish(published, {
      kind: "uploaded-pending-db",
      logo: pending,
    })
    expect(payload.logo).toEqual(pending)
  })

  it("leaves published logo on branding for file draft", () => {
    const file = new File(["x"], "a.png", { type: "image/png" })
    const payload = brandingPayloadForPublish(published, { kind: "file", file, previewUrl: "blob:preview" })
    expect(payload.logo).toEqual(published.logo)
  })

  it("leaves published logo on branding for unchanged draft", () => {
    const payload = brandingPayloadForPublish(published, { kind: "unchanged" })
    expect(payload.logo).toEqual(published.logo)
  })

  it("returns null logo if branding has no logo for unchanged draft", () => {
    const noLogoBranding: PublicBranding = { ...published, logo: null }
    const payload = brandingPayloadForPublish(noLogoBranding, { kind: "unchanged" })
    expect(payload.logo).toBeNull()
  })
})

describe("fileFromLogoDraft / revokeFileDraft", () => {
  it("extracts file only for file drafts", () => {
    const file = new File(["x"], "a.png", { type: "image/png" })
    expect(fileFromLogoDraft({ kind: "file", file, previewUrl: "blob:x" })).toBe(
      file
    )
    expect(fileFromLogoDraft({ kind: "unchanged" })).toBeNull()
  })

  it("revokes object URL for file drafts only", () => {
    const revoke = vi.fn()
    vi.stubGlobal("URL", { ...URL, revokeObjectURL: revoke })
    revokeFileDraft({
      kind: "file",
      file: new File(["x"], "a.png", { type: "image/png" }),
      previewUrl: "blob:x",
    })
    expect(revoke).toHaveBeenCalledWith("blob:x")
    revoke.mockClear()
    revokeFileDraft({ kind: "removed" })
    expect(revoke).not.toHaveBeenCalled()
  })
})
