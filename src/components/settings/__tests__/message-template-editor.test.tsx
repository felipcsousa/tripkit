// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, cleanup, waitFor } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"

const { useIsMobileMock } = vi.hoisted(() => ({
  useIsMobileMock: vi.fn(),
}))

vi.mock("@/hooks/use-is-mobile", () => ({
  useIsMobile: () => useIsMobileMock(),
}))

vi.mock("@/domains/messaging/actions", () => ({
  createTemplateAction: vi.fn(),
  updateTemplateAction: vi.fn(),
}))

vi.mock("@/lib/feedback", () => ({
  showQuickSuccess: vi.fn(),
  showError: vi.fn(),
}))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}))

import { MessageTemplateEditor } from "../message-template-editor"
import {
  createTemplateAction,
  updateTemplateAction,
} from "@/domains/messaging/actions"
import { showQuickSuccess, showError } from "@/lib/feedback"
import type { MessageTemplate } from "@/domains/messaging"

const agencyTemplate: MessageTemplate = {
  id: "t1",
  name: "Boas-vindas lead",
  description: null,
  category: "captação",
  channel: "whatsapp",
  context: "lead",
  body: "Oi {{nome}}, bem-vindo à {{viagem}}!",
  variables: [
    { name: "nome", type: "string" },
    { name: "viagem", type: "string" },
  ],
  sortOrder: 10,
  status: "published",
  isSystem: false,
}

beforeEach(() => {
  useIsMobileMock.mockReturnValue(false)
  vi.clearAllMocks()
})

afterEach(() => cleanup())

describe("MessageTemplateEditor — render & fields", () => {
  it("renders inside a ResponsiveSurface with accessible field labels", () => {
    render(
      <MessageTemplateEditor
        open
        onOpenChange={() => {}}
        mode="create"
      />,
    )
    expect(screen.getByLabelText(/nome do template/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/contexto/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/categoria/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/mensagem/i)).toBeInTheDocument()
  })

  it("create mode starts with lead context and shows lead variables", () => {
    render(
      <MessageTemplateEditor
        open
        onOpenChange={() => {}}
        mode="create"
      />,
    )
    expect(screen.getByRole("button", { name: /inserir variável nome/i })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /inserir variável viagem/i })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /inserir variável valor/i })).not.toBeInTheDocument()
  })

  it("switching context to cobranca reveals valor and vencimento variables", async () => {
    const user = userEvent.setup()
    render(
      <MessageTemplateEditor
        open
        onOpenChange={() => {}}
        mode="create"
      />,
    )
    await user.selectOptions(screen.getByLabelText(/contexto/i), "cobranca")
    expect(screen.getByRole("button", { name: /inserir variável valor/i })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /inserir variável vencimento/i })).toBeInTheDocument()
  })

  it("edit mode prefills fields from the template", () => {
    render(
      <MessageTemplateEditor
        open
        onOpenChange={() => {}}
        mode="edit"
        template={agencyTemplate}
      />,
    )
    expect(screen.getByLabelText(/nome do template/i)).toHaveValue("Boas-vindas lead")
    expect(screen.getByLabelText(/categoria/i)).toHaveValue("captação")
    expect(screen.getByLabelText(/mensagem/i)).toHaveValue(
      "Oi {{nome}}, bem-vindo à {{viagem}}!",
    )
  })
})

describe("MessageTemplateEditor — variable insertion", () => {
  it("clicking a variable button inserts {{nome}} into the body", async () => {
    const user = userEvent.setup()
    render(
      <MessageTemplateEditor
        open
        onOpenChange={() => {}}
        mode="create"
      />,
    )
    const body = screen.getByLabelText(/mensagem/i) as HTMLTextAreaElement
    await user.click(body)
    await user.click(screen.getByRole("button", { name: /inserir variável nome/i }))
    expect(body.value).toContain("{{nome}}")
  })
})

describe("MessageTemplateEditor — preview", () => {
  it("renders a preview region with example values", () => {
    render(
      <MessageTemplateEditor
        open
        onOpenChange={() => {}}
        mode="create"
      />,
    )
    const preview = screen.getByTestId("template-preview")
    expect(preview).toBeInTheDocument()
  })
})

describe("MessageTemplateEditor — save flows", () => {
  it("create mode calls createTemplateAction and closes on success", async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    const onSaved = vi.fn()
    vi.mocked(createTemplateAction).mockResolvedValue({
      ok: true,
      data: agencyTemplate,
    })

    render(
      <MessageTemplateEditor
        open
        onOpenChange={onOpenChange}
        mode="create"
        onSaved={onSaved}
      />,
    )

    await user.type(screen.getByLabelText(/nome do template/i), "Novo")
    await user.type(screen.getByLabelText(/categoria/i), "teste")
    await user.type(
      screen.getByLabelText(/mensagem/i),
      "Oi {{nome}}",
    )
    await user.click(screen.getByRole("button", { name: /salvar template/i }))

    await waitFor(() => {
      expect(createTemplateAction).toHaveBeenCalledTimes(1)
    })
    expect(showQuickSuccess).toHaveBeenCalled()
    expect(onSaved).toHaveBeenCalled()
  })

  it("edit mode calls updateTemplateAction with the template id", async () => {
    const user = userEvent.setup()
    vi.mocked(updateTemplateAction).mockResolvedValue({
      ok: true,
      data: agencyTemplate,
    })

    render(
      <MessageTemplateEditor
        open
        onOpenChange={() => {}}
        mode="edit"
        template={agencyTemplate}
      />,
    )

    await user.click(screen.getByRole("button", { name: /salvar alterações/i }))

    await waitFor(() => {
      expect(updateTemplateAction).toHaveBeenCalledWith(
        expect.objectContaining({ id: "t1" }),
      )
    })
  })

  it("shows centralized feedback error when the action fails", async () => {
    const user = userEvent.setup()
    vi.mocked(createTemplateAction).mockResolvedValue({
      ok: false,
      error: "Não foi possível salvar o template.",
    })

    render(
      <MessageTemplateEditor
        open
        onOpenChange={() => {}}
        mode="create"
      />,
    )

    await user.type(screen.getByLabelText(/nome do template/i), "Novo")
    await user.type(screen.getByLabelText(/categoria/i), "teste")
    await user.type(screen.getByLabelText(/mensagem/i), "Oi {{nome}}")
    await user.click(screen.getByRole("button", { name: /salvar template/i }))

    await waitFor(() => {
      expect(showError).toHaveBeenCalled()
    })
  })
})
