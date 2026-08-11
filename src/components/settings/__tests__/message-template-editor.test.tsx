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
  sanitizeErrorMessage: (raw: string) =>
    /PGRST\d+|https?:\/\//.test(raw)
      ? "Algo deu errado. Tente novamente em instantes."
      : raw,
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

describe("MessageTemplateEditor — helper text", () => {
  it("renders concise PT-BR helpers for Contexto, Categoria, and variable insertion", () => {
    render(
      <MessageTemplateEditor
        open
        onOpenChange={() => {}}
        mode="create"
      />,
    )
    // Contexto helper
    const contextoHelper = document.getElementById(
      screen.getByLabelText(/contexto/i).getAttribute("aria-describedby")!,
    )
    expect(contextoHelper).toHaveTextContent(/etapa do funil/i)
    // Categoria helper
    const categoriaHelper = document.getElementById(
      screen.getByLabelText(/categoria/i).getAttribute("aria-describedby")!,
    )
    expect(categoriaHelper).toHaveTextContent(/objetivo/i)
    // Mensagem helper mentions inserting variables
    const mensagemHelper = document.getElementById(
      screen.getByLabelText(/mensagem/i).getAttribute("aria-describedby")!.split(" ")[0],
    )
    expect(mensagemHelper).toHaveTextContent(/variáveis/i)
  })
})

describe("MessageTemplateEditor — cancel & dirty close", () => {
  it("clean editor: Cancel button closes the editor immediately", async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(
      <MessageTemplateEditor
        open
        onOpenChange={onOpenChange}
        mode="create"
      />,
    )
    await user.click(screen.getByTestId("template-editor-cancel"))
    expect(onOpenChange).toHaveBeenCalledWith(false)
    // No confirm should appear when nothing is dirty
    expect(screen.queryByTestId("template-editor-discard-cancel")).not.toBeInTheDocument()
  })

  it("dirty editor: Cancel button opens the discard confirm instead of closing", async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(
      <MessageTemplateEditor
        open
        onOpenChange={onOpenChange}
        mode="create"
      />,
    )
    // Make the form dirty
    await user.type(screen.getByLabelText(/nome do template/i), "Rascunho")

    await user.click(screen.getByTestId("template-editor-cancel"))

    // The editor surface stays open (onOpenChange(false) NOT called)
    expect(onOpenChange).not.toHaveBeenCalledWith(false)
    // Confirm surfaces with both decision buttons
    expect(screen.getByTestId("template-editor-discard-cancel")).toBeInTheDocument()
    expect(screen.getByTestId("template-editor-discard-confirm")).toBeInTheDocument()
    expect(screen.getByText(/descartar alterações\?/i)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /continuar editando/i })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /descartar alterações/i })).toBeInTheDocument()
  })

  it("Continuar editando keeps the editor open and dismisses the confirm", async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(
      <MessageTemplateEditor
        open
        onOpenChange={onOpenChange}
        mode="create"
      />,
    )
    await user.type(screen.getByLabelText(/mensagem/i), "Oi")
    await user.click(screen.getByTestId("template-editor-cancel"))

    const continueBtn = screen.getByTestId("template-editor-discard-cancel")
    await user.click(continueBtn)

    expect(onOpenChange).not.toHaveBeenCalledWith(false)
    expect(screen.queryByTestId("template-editor-discard-cancel")).not.toBeInTheDocument()
    // The form is still visible
    expect(screen.getByLabelText(/nome do template/i)).toBeInTheDocument()
  })

  it("Descartar alterações closes the editor without saving", async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(
      <MessageTemplateEditor
        open
        onOpenChange={onOpenChange}
        mode="create"
      />,
    )
    await user.type(screen.getByLabelText(/nome do template/i), "Rascunho")
    await user.click(screen.getByTestId("template-editor-cancel"))

    await user.click(screen.getByTestId("template-editor-discard-confirm"))

    expect(onOpenChange).toHaveBeenCalledWith(false)
    // Save action was never invoked
    expect(createTemplateAction).not.toHaveBeenCalled()
  })

  it("dirty editor: surface X close opens the discard confirm without unmounting", async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(
      <MessageTemplateEditor
        open
        onOpenChange={onOpenChange}
        mode="create"
      />,
    )
    await user.type(screen.getByLabelText(/categoria/i), "captação")

    // The ResponsiveSurface renders an X close button (data-slot=sheet-close).
    // Clicking it should hit the wrapper's gate, not unmount the form.
    const closeButton = document.querySelector(
      '[data-slot="sheet-close"]',
    ) as HTMLElement | null
    expect(closeButton).toBeTruthy()
    if (closeButton) await user.click(closeButton)

    // Parent was NOT asked to close (gate intercepted)
    expect(onOpenChange).not.toHaveBeenCalledWith(false)
    // Discard confirm surfaced and form is still mounted
    expect(screen.getByTestId("template-editor-discard-confirm")).toBeInTheDocument()
    expect(screen.getByLabelText(/categoria/i)).toBeInTheDocument()
  })

  it("edit mode: editing an existing field triggers the dirty gate on close", async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(
      <MessageTemplateEditor
        open
        onOpenChange={onOpenChange}
        mode="edit"
        template={agencyTemplate}
      />,
    )
    await user.clear(screen.getByLabelText(/nome do template/i))
    await user.type(screen.getByLabelText(/nome do template/i), "Editado")

    await user.click(screen.getByTestId("template-editor-cancel"))

    expect(onOpenChange).not.toHaveBeenCalledWith(false)
    expect(screen.getByTestId("template-editor-discard-confirm")).toBeInTheDocument()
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

describe("MessageTemplateEditor — inline error region", () => {
  it("renders a persistent inline error when create fails", async () => {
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
    await user.type(screen.getByLabelText(/mensagem/i), "Oi")
    await user.click(screen.getByRole("button", { name: /salvar template/i }))

    const inline = await screen.findByTestId("template-editor-error")
    expect(inline).toHaveTextContent(/não foi possível salvar/i)
    expect(inline).toHaveAttribute("role", "alert")
    expect(inline).toHaveAttribute("aria-live", "polite")
    // Centralized feedback is still invoked
    expect(showError).toHaveBeenCalled()
  })

  it("sanitizes technical error text before displaying it inline", async () => {
    const user = userEvent.setup()
    vi.mocked(createTemplateAction).mockResolvedValue({
      ok: false,
      error: "PGRST116 something went wrong",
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
    await user.type(screen.getByLabelText(/mensagem/i), "Oi")
    await user.click(screen.getByRole("button", { name: /salvar template/i }))

    const inline = await screen.findByTestId("template-editor-error")
    expect(inline.textContent).not.toMatch(/PGRST116/)
    expect(inline.textContent).toMatch(/algo deu errado/i)
  })

  it("clears the inline error on the next submission attempt", async () => {
    const user = userEvent.setup()
    vi.mocked(createTemplateAction).mockResolvedValueOnce({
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
    await user.type(screen.getByLabelText(/mensagem/i), "Oi")
    await user.click(screen.getByRole("button", { name: /salvar template/i }))
    await screen.findByTestId("template-editor-error")

    // On retry the inline error should clear before the new action resolves.
    vi.mocked(createTemplateAction).mockResolvedValueOnce({
      ok: true,
      data: agencyTemplate,
    })
    await user.click(screen.getByRole("button", { name: /salvar template/i }))

    await waitFor(() => {
      expect(screen.queryByTestId("template-editor-error")).not.toBeInTheDocument()
    })
  })

  it("edit mode inline error mirrors the centralized toast on update failure", async () => {
    const user = userEvent.setup()
    vi.mocked(updateTemplateAction).mockResolvedValue({
      ok: false,
      error: "Sem permissão para gerenciar templates.",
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

    const inline = await screen.findByTestId("template-editor-error")
    expect(inline).toHaveTextContent(/sem permissão/i)
    expect(showError).toHaveBeenCalledWith(
      expect.stringMatching(/sem permissão/i),
    )
  })
})

describe("MessageTemplateEditor — cross-template draft reset", () => {
  it("does not fire the discard dialog when the sheet reopens for a different template without edits", async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    const { rerender } = render(
      <MessageTemplateEditor
        open
        onOpenChange={onOpenChange}
        mode="edit"
        template={agencyTemplate}
      />,
    )

    // Reopen for a different template (no edits were made). The gate
    // must compare against the NEW template's props, not a stale
    // snapshot of the previous one.
    rerender(
      <MessageTemplateEditor
        open
        onOpenChange={onOpenChange}
        mode="edit"
        template={{ ...agencyTemplate, id: "t2", name: "Outro template" }}
      />,
    )

    // Close without typing: no discard confirm should appear.
    const close = document.querySelector('[data-slot="sheet-close"]') as HTMLElement
    await user.click(close)
    expect(
      screen.queryByTestId("template-editor-discard-cancel")
    ).not.toBeInTheDocument()
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
