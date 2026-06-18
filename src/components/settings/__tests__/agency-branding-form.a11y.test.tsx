// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, cleanup } from "@testing-library/react"
import { axe } from "vitest-axe"
import { AgencyBrandingForm } from "../agency-branding-form"

vi.mock("@/domains/agencies/actions", () => ({
  uploadAgencyLogoAction: () => Promise.resolve({ ok: true, url: "", storagePath: "" }),
  removeAgencyLogoAction: () => Promise.resolve({ ok: true }),
  updateAgencyBrandingAction: () => Promise.resolve({ ok: true }),
}))

afterEach(() => cleanup())

describe("AgencyBrandingForm a11y", () => {
  it("has no axe violations in owner mode", async () => {
    const { container } = render(
      <AgencyBrandingForm
        agencyId="agency-1"
        agencyName="Test"
        initialBranding={{ logo: null, accent: null, copy: null }}
        canEdit={true}
      />
    )
    expect(await axe(container)).toHaveNoViolations()
  })

  it("has no axe violations in member mode (read-only)", async () => {
    const { container } = render(
      <AgencyBrandingForm
        agencyId="agency-1"
        agencyName="Test"
        initialBranding={{ logo: null, accent: null, copy: null }}
        canEdit={false}
      />
    )
    expect(await axe(container)).toHaveNoViolations()
  })
})
