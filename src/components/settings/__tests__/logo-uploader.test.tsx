// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { LogoUploader } from "../logo-uploader"
import type { Logo } from "@/domains/agencies"

const uploadMock = vi.fn()
const removeMock = vi.fn()
const extractMock = vi.fn()

vi.mock("@/domains/agencies/actions", () => ({
  uploadAgencyLogoAction: (...args: unknown[]) => uploadMock(...args),
  removeAgencyLogoAction: (...args: unknown[]) => removeMock(...args),
}))

vi.mock("../extract-logo-color", () => ({
  extractDominantColor: (...args: unknown[]) => extractMock(...args),
}))

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

const fakeLogo: Logo = {
  value: "https://example.supabase.co/storage/v1/object/public/agency-logos/agency-1/logo.png",
  storagePath: "agency-1/logo.png",
}

const fakeFile = new File(["hello"], "logo.png", { type: "image/png" })

describe("LogoUploader", () => {
  it("renders empty state when value is null", () => {
    render(<LogoUploader value={null} onChange={() => {}} />)
    expect(screen.getByText(/enviar logo/i)).toBeInTheDocument()
    expect(screen.getByText(/png, jpg ou webp/i)).toBeInTheDocument()
  })

  it("renders logo image when value is set", () => {
    render(<LogoUploader value={fakeLogo} onChange={() => {}} />)
    const img = screen.getByAltText(/logo de/i)
    expect(img).toHaveAttribute("src", fakeLogo.value)
  })

  it("renders Trocar and Remover buttons when value is set", () => {
    render(<LogoUploader value={fakeLogo} onChange={() => {}} />)
    expect(screen.getByRole("button", { name: /trocar/i })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /remover/i })).toBeInTheDocument()
  })

  it("calls onChange with null when Remover is clicked and storagePath exists", async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    removeMock.mockResolvedValue({ ok: true })

    render(<LogoUploader value={fakeLogo} onChange={onChange} />)
    await user.click(screen.getByRole("button", { name: /remover/i }))

    await waitFor(() => {
      expect(removeMock).toHaveBeenCalledWith({ storagePath: fakeLogo.storagePath })
    })
    expect(onChange).toHaveBeenCalledWith(null)
  })

  it("disables buttons when disabled prop is true", () => {
    render(<LogoUploader value={fakeLogo} onChange={() => {}} disabled />)
    expect(screen.getByRole("button", { name: /trocar/i })).toBeDisabled()
    expect(screen.getByRole("button", { name: /remover/i })).toBeDisabled()
  })

  it("calls onDetectedColor with the extracted hex after successful upload", async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const onDetectedColor = vi.fn()
    uploadMock.mockResolvedValue({
      ok: true,
      url: "https://example.com/uploaded.png",
      storagePath: "agency-1/uploaded.png",
    })
    extractMock.mockResolvedValue("#FF6B35")

    render(
      <LogoUploader
        value={null}
        onChange={onChange}
        onDetectedColor={onDetectedColor}
      />
    )

    const input = screen.getByLabelText(/selecionar arquivo de logo/i) as HTMLInputElement
    await user.upload(input, fakeFile)

    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith({
        value: "https://example.com/uploaded.png",
        storagePath: "agency-1/uploaded.png",
      })
    })
    await waitFor(() => {
      expect(extractMock).toHaveBeenCalledWith("https://example.com/uploaded.png")
    })
    await waitFor(() => {
      expect(onDetectedColor).toHaveBeenCalledWith("#FF6B35")
    })
  })

  it("calls onDetectedColor with null after remove", async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const onDetectedColor = vi.fn()
    removeMock.mockResolvedValue({ ok: true })

    render(
      <LogoUploader
        value={fakeLogo}
        onChange={onChange}
        onDetectedColor={onDetectedColor}
      />
    )
    await user.click(screen.getByRole("button", { name: /remover/i }))

    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith(null)
    })
    expect(onDetectedColor).toHaveBeenCalledWith(null)
  })

  it("calls onDetectedColor with null when extraction fails", async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const onDetectedColor = vi.fn()
    uploadMock.mockResolvedValue({
      ok: true,
      url: "https://example.com/cors-blocked.png",
      storagePath: "agency-1/cors-blocked.png",
    })
    extractMock.mockResolvedValue(null)

    render(
      <LogoUploader
        value={null}
        onChange={onChange}
        onDetectedColor={onDetectedColor}
      />
    )

    const input = screen.getByLabelText(/selecionar arquivo de logo/i) as HTMLInputElement
    await user.upload(input, fakeFile)

    await waitFor(() => {
      expect(onDetectedColor).toHaveBeenCalledWith(null)
    })
  })
})
