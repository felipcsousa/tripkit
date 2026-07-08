// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react"

vi.mock("@/domains/messaging/actions", () => ({
  listTemplatesAction: vi.fn(),
}))
vi.mock("@/hooks/use-is-mobile", () => ({
  useIsMobile: () => false,
}))

import { LeadTemplatePickerButton } from "../lead-template-picker-button"
import { listTemplatesAction } from "@/domains/messaging/actions"
import type { MessageTemplate } from "@/domains/messaging"

const templates: MessageTemplate[] = [
  {
    id: "t1",
    name: "Confirmação de inscrição",
    description: null,
    category: "inscricao",
    channel: "whatsapp",
    body: "Olá {{nome}}!",
    variables: [{ name: "nome", type: "string" }],
    sortOrder: 10,
    status: "published",
    isSystem: true,
  },
]

describe("LeadTemplatePickerButton", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })
  afterEach(() => {
    cleanup()
  })

  it("renderiza o gatilho Modelos e busca templates ao abrir", async () => {
    vi.mocked(listTemplatesAction).mockResolvedValue({ ok: true, data: templates })
    render(<LeadTemplatePickerButton fullName="Maria Silva" phone="(11) 99999-8888" />)

    expect(screen.getByText("Modelos")).toBeInTheDocument()

    fireEvent.click(screen.getByText("Modelos"))

    await waitFor(() => {
      expect(listTemplatesAction).toHaveBeenCalledOnce()
    })
    await waitFor(() => {
      expect(screen.getByText("Confirmação de inscrição")).toBeInTheDocument()
    })
  })

  it("busca templates apenas uma vez (cacheia após a primeira abertura)", async () => {
    vi.mocked(listTemplatesAction).mockResolvedValue({ ok: true, data: templates })
    render(<LeadTemplatePickerButton fullName="Maria" phone="(11) 99999-8888" />)

    fireEvent.click(screen.getByText("Modelos"))
    await waitFor(() => {
      expect(listTemplatesAction).toHaveBeenCalledOnce()
      expect(screen.getByText("Confirmação de inscrição")).toBeInTheDocument()
    })

    // fecha e reabre: não deve chamar de novo
    fireEvent.click(screen.getByText("Modelos"))
    expect(listTemplatesAction).toHaveBeenCalledOnce()
  })

  it("renderiza estado de erro com mensagem localizada quando a action falhar", async () => {
    vi.mocked(listTemplatesAction).mockResolvedValue({
      ok: false,
      error: "Não foi possível carregar os modelos. Tente novamente em alguns instantes.",
    })
    render(<LeadTemplatePickerButton fullName="Maria" phone="(11) 99999-8888" />)

    fireEvent.click(screen.getByText("Modelos"))

    await waitFor(() => {
      expect(
        screen.getByText(
          "Não foi possível carregar os modelos. Tente novamente em alguns instantes."
        )
      ).toBeInTheDocument()
    })
  })

  it("exercita o pick: abrir → template visível → CTA wa.me href renderizado", async () => {
    // Primary behavior test: opens the picker, the template list renders,
    // and the compose pipeline produces a wa.me deep link for the
    // auto-selected first template. This is the end-to-end happy path
    // that proves the picker's primary function (select + compose + CTA).
    vi.mocked(listTemplatesAction).mockResolvedValue({ ok: true, data: templates })
    render(
      <LeadTemplatePickerButton fullName="Maria Silva" phone="(11) 99999-8888" />
    )

    fireEvent.click(screen.getByText("Modelos"))

    // Template row is visible
    await waitFor(() => {
      expect(screen.getByText("Confirmação de inscrição")).toBeInTheDocument()
    })

    // Compose pipeline ran: wa.me link exists with the rendered body
    await waitFor(() => {
      const link = document.querySelector('a[href*="wa.me"]')
      expect(link).not.toBeNull()
      const href = (link as HTMLAnchorElement).getAttribute("href") ?? ""
      expect(href).toContain("wa.me/5511999998888")
      // The body must contain the variable substitution (nome → Maria)
      expect(href).toContain("Maria")
    })
  })

  it("renderiza o firstName derivado do fullName no preview", async () => {
    vi.mocked(listTemplatesAction).mockResolvedValue({ ok: true, data: templates })
    render(
      <LeadTemplatePickerButton fullName="João Carlos Silva" phone="(11) 99999-8888" />
    )

    fireEvent.click(screen.getByText("Modelos"))

    await waitFor(() => {
      const link = document.querySelector('a[href*="wa.me"]') as HTMLAnchorElement
      expect(link).not.toBeNull()
      expect(link.getAttribute("href") ?? "").toContain("Jo%C3%A3o")
    })
  })
})
