// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, cleanup, waitFor } from "@testing-library/react"

const { useIsMobileMock } = vi.hoisted(() => ({
  useIsMobileMock: vi.fn(),
}))

vi.mock("@/hooks/use-is-mobile", () => ({
  useIsMobile: () => useIsMobileMock(),
}))

vi.mock("@/domains/messaging/actions", () => ({
  listTemplatesForContextAction: vi.fn(),
  logTemplateComposedAction: vi.fn(),
}))

import { WhatsAppComposer } from "../whatsapp-composer"
import { listTemplatesForContextAction } from "@/domains/messaging/actions"
import type { MessageTemplate, MessageComposeContext } from "@/domains/messaging"

const templates: MessageTemplate[] = [
  {
    id: "t1",
    name: "Boas-vindas",
    description: "Primeiro contato.",
    category: "inscricao",
    channel: "whatsapp",
    context: "lead",
    body: "Olá {{nome}}, bem-vindo à {{viagem}}!",
    variables: [
      { name: "nome", type: "string" },
      { name: "viagem", type: "string" },
    ],
    sortOrder: 10,
    status: "published",
    isSystem: true,
  },
]

const context: MessageComposeContext = {
  context: "lead",
  phone: "(11) 99999-8888",
  values: { nome: "Maria", viagem: "Patagônia" },
}

beforeEach(() => {
  useIsMobileMock.mockReturnValue(false)
  vi.mocked(listTemplatesForContextAction).mockResolvedValue({
    ok: true,
    data: templates,
  })
})

afterEach(() => cleanup())

async function renderLoaded() {
  render(
    <WhatsAppComposer
      composeContext={context}
      open
      onOpenChange={() => {}}
    />,
  )
  await waitFor(() => {
    expect(screen.getByRole("button", { name: /boas-vindas/i })).toBeInTheDocument()
  })
}

describe("WhatsAppComposer — accessibility", () => {
  it("each template button has an accessible name", async () => {
    await renderLoaded()
    const buttons = screen.getAllByRole("button", { name: /boas-vindas/i })
    expect(buttons.length).toBeGreaterThan(0)
    for (const button of buttons) {
      expect(button.textContent).toBeTruthy()
    }
  })

  it("textarea has an accessible label", async () => {
    await renderLoaded()
    const textarea = screen.getByRole("textbox", { name: /mensagem/i })
    expect(textarea.tagName).toBe("TEXTAREA")
  })

  it("Começar sem template button has accessible name", async () => {
    await renderLoaded()
    const btn = screen.getByRole("button", { name: /começar sem template/i })
    expect(btn).toHaveAttribute("type", "button")
  })

  it("error messages use role=alert", async () => {
    vi.mocked(listTemplatesForContextAction).mockResolvedValue({
      ok: false,
      error: "Falha.",
    })
    render(
      <WhatsAppComposer
        composeContext={context}
        open
        onOpenChange={() => {}}
      />,
    )
    await waitFor(() => {
      const alert = screen.getByRole("alert")
      expect(alert).toBeInTheDocument()
    })
  })

  it("Abrir no WhatsApp CTA has accessible name", async () => {
    await renderLoaded()
    const cta = screen.getByRole("button", { name: /abrir no whatsapp/i })
    expect(cta).toBeInTheDocument()
  })
})
