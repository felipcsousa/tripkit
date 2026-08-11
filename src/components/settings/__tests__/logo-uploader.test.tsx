// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup, fireEvent } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { LogoUploader } from "../logo-uploader"

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

const fakeFile = new File(["hello"], "logo.png", { type: "image/png" })
const displayUrl =
  "https://example.supabase.co/storage/v1/object/public/agency-logos/agency-1/logo.png"

describe("LogoUploader", () => {
  it("renders empty state when displayUrl is null", () => {
    render(
      <LogoUploader
        displayUrl={null}
        onFileSelected={() => {}}
        onRemove={() => {}}
      />
    )
    expect(screen.getByText(/enviar logo/i)).toBeInTheDocument()
    expect(screen.getByText(/arraste ou clique/i)).toBeInTheDocument()
  })

  it("shows a tokenized keyboard focus ring on the drop zone", () => {
    render(
      <LogoUploader displayUrl={null} onFileSelected={() => {}} onRemove={() => {}} />
    )
    expect(screen.getByTestId("logo-drop-zone")).toHaveClass(
      "focus-visible:ring-2",
      "focus-visible:ring-ring"
    )
  })

  it("renders logo image when displayUrl is set", () => {
    render(
      <LogoUploader
        displayUrl={displayUrl}
        onFileSelected={() => {}}
        onRemove={() => {}}
      />
    )
    const img = screen.getByAltText(/logo de/i)
    expect(img).toHaveAttribute("src", displayUrl)
  })

  it("renders Trocar and Remover buttons when displayUrl is set", () => {
    render(
      <LogoUploader
        displayUrl={displayUrl}
        onFileSelected={() => {}}
        onRemove={() => {}}
      />
    )
    expect(screen.getByRole("button", { name: /trocar/i })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /remover/i })).toBeInTheDocument()
  })

  it("calls onFileSelected with the file and does not call upload actions", async () => {
    const user = userEvent.setup()
    const onFileSelected = vi.fn()

    render(
      <LogoUploader
        displayUrl={null}
        onFileSelected={onFileSelected}
        onRemove={() => {}}
      />
    )

    const input = screen.getByLabelText(
      /selecionar arquivo de logo/i
    ) as HTMLInputElement
    await user.upload(input, fakeFile)

    expect(onFileSelected).toHaveBeenCalledTimes(1)
    expect(onFileSelected).toHaveBeenCalledWith(fakeFile)
  })

  it("calls onRemove when remove is clicked", async () => {
    const user = userEvent.setup()
    const onRemove = vi.fn()

    render(
      <LogoUploader
        displayUrl={displayUrl}
        onFileSelected={() => {}}
        onRemove={onRemove}
      />
    )
    await user.click(screen.getByTestId("logo-remove"))

    expect(onRemove).toHaveBeenCalledTimes(1)
  })

  it("disables buttons when disabled prop is true", () => {
    render(
      <LogoUploader
        displayUrl={displayUrl}
        onFileSelected={() => {}}
        onRemove={() => {}}
        disabled
      />
    )
    expect(screen.getByRole("button", { name: /trocar/i })).toBeDisabled()
    expect(screen.getByRole("button", { name: /remover/i })).toBeDisabled()
  })

  it("shows PT-BR error for invalid file type", () => {
    const onFileSelected = vi.fn()
    const badFile = new File(["x"], "logo.gif", { type: "image/gif" })

    render(
      <LogoUploader
        displayUrl={null}
        onFileSelected={onFileSelected}
        onRemove={() => {}}
      />
    )

    const input = screen.getByLabelText(
      /selecionar arquivo de logo/i
    ) as HTMLInputElement
    // fireEvent bypasses the accept filter that userEvent.upload enforces
    fireEvent.change(input, { target: { files: [badFile] } })

    expect(screen.getByRole("alert")).toHaveTextContent(
      /tipo de arquivo não permitido/i
    )
    expect(onFileSelected).not.toHaveBeenCalled()
  })

  it("shows PT-BR error when file exceeds 500 KB", async () => {
    const user = userEvent.setup()
    const onFileSelected = vi.fn()
    const oversized = new File([new Uint8Array(524289)], "logo.png", {
      type: "image/png",
    })

    render(
      <LogoUploader
        displayUrl={null}
        onFileSelected={onFileSelected}
        onRemove={() => {}}
      />
    )

    const input = screen.getByLabelText(
      /selecionar arquivo de logo/i
    ) as HTMLInputElement
    await user.upload(input, oversized)

    expect(screen.getByRole("alert")).toHaveTextContent(/excede 500 kb/i)
    expect(onFileSelected).not.toHaveBeenCalled()
  })

  it("shows pending spinner when pending is true", () => {
    render(
      <LogoUploader
        displayUrl={null}
        onFileSelected={() => {}}
        onRemove={() => {}}
        pending
      />
    )
    // Loader replaces ImagePlus in the empty drop zone
    expect(screen.getByText(/enviar logo/i)).toBeInTheDocument()
    expect(
      document.querySelector(".animate-spin")
    ).toBeInTheDocument()
  })
})
