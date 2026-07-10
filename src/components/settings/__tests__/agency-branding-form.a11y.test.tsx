// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest"
import { render, screen, cleanup, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { axe } from "vitest-axe"
import { AgencyBrandingForm } from "../agency-branding-form"

const publishMock = vi.fn()
const extractMock = vi.fn()

vi.mock("@/domains/agencies/actions", () => ({
  publishAgencyBrandingAction: (...args: unknown[]) => publishMock(...args),
}))

vi.mock("../extract-logo-color", () => ({
  extractDominantColor: (...args: unknown[]) => extractMock(...args),
}))

beforeEach(() => {
  publishMock.mockResolvedValue({
    ok: true,
    branding: { logo: null, accent: null, copy: null },
  })
  extractMock.mockResolvedValue(null)
  vi.stubGlobal("URL", {
    ...URL,
    createObjectURL: vi.fn(() => "blob:preview-logo"),
    revokeObjectURL: vi.fn(),
  })
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.unstubAllGlobals()
})

const emptyBranding = { logo: null, accent: null, copy: null }

describe("AgencyBrandingForm a11y", () => {
  it("has no axe violations in owner mode", async () => {
    const { container } = render(
      <AgencyBrandingForm
        agencyId="agency-1"
        agencyName="Test"
        initialBranding={emptyBranding}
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
        initialBranding={emptyBranding}
        canEdit={false}
      />
    )
    expect(await axe(container)).toHaveNoViolations()
  })
})

describe("AgencyBrandingForm design system", () => {
  it("uses dark save CTA and does not put emoji in the save button", () => {
    render(
      <AgencyBrandingForm
        agencyId="agency-1"
        agencyName="Test"
        initialBranding={emptyBranding}
        canEdit={true}
      />
    )
    const save = screen.getByRole("button", { name: /salvar alterações/i })
    expect(save.textContent).not.toMatch(/✓/)
    // Dark variant: ink background token
    expect(save.className).toMatch(/bg-foreground/)
  })

  it("uses hairline sections with Fraunces headings, not Panel cards", () => {
    const { container } = render(
      <AgencyBrandingForm
        agencyId="agency-1"
        agencyName="Test"
        initialBranding={emptyBranding}
        canEdit={true}
      />
    )
    const identity = screen.getByRole("heading", { name: /identidade visual/i })
    const messages = screen.getByRole("heading", { name: /mensagens ao viajante/i })
    expect(identity.tagName).toBe("H2")
    expect(identity.className).toMatch(/font-display/)
    expect(messages.className).toMatch(/font-display/)
    // Sections are hairline-separated <section>s, not Panel card chrome.
    expect(container.querySelector(".border-border-hairline")).not.toBeNull()
    expect(container.querySelector('[class*="rounded-2xl"][class*="bg-card"]')).toBeNull()
    // Panel titles used text-[15px] font-semibold; editorial H2s do not.
    expect(identity.className).not.toMatch(/text-\[15px\]/)
  })

  it("previews message states when switching preview tabs", async () => {
    const user = userEvent.setup()
    render(
      <AgencyBrandingForm
        agencyId="agency-1"
        agencyName="Test"
        initialBranding={{
          logo: null,
          accent: null,
          copy: {
            success: "Mensagem custom de sucesso.",
            closed: null,
            deadline_passed: null,
          },
        }}
        canEdit={true}
      />
    )
    await user.click(screen.getByRole("tab", { name: /sucesso/i }))
    // Preview surface (not the textarea) shows the custom success copy.
    expect(screen.getByText(/interesse enviado/i)).toBeInTheDocument()
    const previewCopy = screen.getByText("Mensagem custom de sucesso.", {
      selector: "p",
    })
    expect(previewCopy).toBeInTheDocument()
  })

  it("offers Descartar when dirty", async () => {
    const user = userEvent.setup()
    render(
      <AgencyBrandingForm
        agencyId="agency-1"
        agencyName="Test"
        initialBranding={emptyBranding}
        canEdit={true}
      />
    )
    const discard = screen.getByRole("button", { name: /descartar/i })
    expect(discard).toBeDisabled()
    const successField = screen.getByLabelText(/mensagem de sucesso/i)
    await user.type(successField, "Olá")
    expect(discard).not.toBeDisabled()
  })

  it("shows publish helper microcopy", () => {
    render(
      <AgencyBrandingForm
        agencyId="agency-1"
        agencyName="Test"
        initialBranding={emptyBranding}
        canEdit={true}
      />
    )
    expect(
      screen.getByText(/só valem depois de Salvar/i)
    ).toBeInTheDocument()
  })

  it("does not call upload on file select; calls publish on save with FormData", async () => {
    const user = userEvent.setup()
    const fakeFile = new File(["hello"], "logo.png", { type: "image/png" })
    publishMock.mockResolvedValue({
      ok: true,
      branding: {
        logo: {
          value: "https://example.com/logo.png",
          storagePath: "agency-1/logo.png",
        },
        accent: null,
        copy: null,
      },
    })

    render(
      <AgencyBrandingForm
        agencyId="agency-1"
        agencyName="Test"
        initialBranding={emptyBranding}
        canEdit={true}
      />
    )

    const input = screen.getByLabelText(
      /selecionar arquivo de logo/i
    ) as HTMLInputElement
    await user.upload(input, fakeFile)

    expect(publishMock).not.toHaveBeenCalled()

    // User-observable: preview shows the selected logo immediately.
    await waitFor(() => {
      expect(screen.getByAltText(/logo de agência/i)).toHaveAttribute(
        "src",
        "blob:preview-logo"
      )
    })

    await user.click(screen.getByRole("button", { name: /salvar alterações/i }))

    await waitFor(() => {
      expect(publishMock).toHaveBeenCalledTimes(1)
    })

    const [inputArg, formData] = publishMock.mock.calls[0] as [
      { branding: unknown; removeLogo?: boolean },
      FormData | undefined,
    ]
    expect(inputArg.removeLogo).toBe(false)
    expect(formData).toBeInstanceOf(FormData)
    expect(formData?.get("file")).toBeInstanceOf(File)
  })
})

describe("AgencyBrandingForm lastPublished discard", () => {
  it("after successful save, discard restores post-save branding not initial props", async () => {
    const user = userEvent.setup()
    publishMock.mockResolvedValue({
      ok: true,
      branding: {
        logo: null,
        accent: { bg: "#111111", fg: "#FFFFFF" },
        copy: { success: "Custom", closed: null, deadline_passed: null },
      },
    })

    render(
      <AgencyBrandingForm
        agencyId="agency-1"
        agencyName="Test"
        initialBranding={emptyBranding}
        canEdit={true}
      />
    )

    const successField = screen.getByLabelText(
      /mensagem de sucesso/i
    ) as HTMLTextAreaElement
    await user.type(successField, "Draft before save")
    await user.click(screen.getByRole("button", { name: /salvar alterações/i }))

    await waitFor(() => {
      expect(publishMock).toHaveBeenCalledTimes(1)
    })
    await waitFor(() => {
      expect(successField.value).toBe("Custom")
    })

    await user.clear(successField)
    await user.type(successField, "Other")
    expect(successField.value).toBe("Other")

    await user.click(screen.getByRole("button", { name: /descartar/i }))

    expect(successField.value).toBe("Custom")
  })
})

describe("AgencyBrandingForm low-contrast accent warning", () => {
  it("shows contrast warning for low-contrast accent without disabling save", async () => {
    const user = userEvent.setup()
    render(
      <AgencyBrandingForm
        agencyId="a"
        agencyName="Test"
        initialBranding={{
          logo: null,
          accent: { bg: "#16A34A", fg: "#FFFFFF" },
          copy: null,
        }}
        canEdit
      />
    )

    expect(
      screen.getByText(/pode deixar o botão difícil de ler/i)
    ).toBeInTheDocument()

    // Warning must not block save: dirty → save remains enabled
    const successField = screen.getByLabelText(
      /mensagem de sucesso/i
    ) as HTMLTextAreaElement
    await user.type(successField, "x")
    const save = screen.getByRole("button", { name: /salvar alterações/i })
    expect(save).not.toBeDisabled()
  })
})
