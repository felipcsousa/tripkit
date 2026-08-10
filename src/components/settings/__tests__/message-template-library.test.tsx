// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, cleanup, waitFor } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"

vi.mock("@/domains/messaging/actions", () => ({
  listManageableTemplatesAction: vi.fn(),
  createTemplateAction: vi.fn(),
  updateTemplateAction: vi.fn(),
  duplicateTemplateAction: vi.fn(),
  setTemplateActiveAction: vi.fn(),
  deleteTemplateAction: vi.fn(),
}))

vi.mock("@/lib/feedback", () => ({
  showQuickSuccess: vi.fn(),
  showError: vi.fn(),
}))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}))

// Editor is lazy-loaded — stub it so the library test focuses on list behavior.
vi.mock("@/components/settings/message-template-editor", () => ({
  MessageTemplateEditor: vi.fn(() => (
    <div data-testid="editor-stub" />
  )),
}))

import { MessageTemplateLibrary } from "../message-template-library"
import {
  duplicateTemplateAction,
  setTemplateActiveAction,
  deleteTemplateAction,
} from "@/domains/messaging/actions"
import { showQuickSuccess, showError } from "@/lib/feedback"
import type { MessageTemplate } from "@/domains/messaging"

const agencyTemplate: MessageTemplate = {
  id: "a1",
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

const inactiveAgencyTemplate: MessageTemplate = {
  ...agencyTemplate,
  id: "a2",
  name: "Cobrança inativa",
  context: "cobranca",
  status: "draft",
}

const nativeTemplate: MessageTemplate = {
  id: "n1",
  name: "Confirmação Sherdb",
  description: null,
  category: "padrão",
  channel: "whatsapp",
  context: "lead",
  body: "Olá {{nome}}! Confirmando {{viagem}}.",
  variables: [
    { name: "nome", type: "string" },
    { name: "viagem", type: "string" },
  ],
  sortOrder: 0,
  status: "published",
  isSystem: true,
}

beforeEach(() => {
  vi.clearAllMocks()
})

afterEach(() => cleanup())

describe("MessageTemplateLibrary — section header", () => {
  it("renders the section header with editorial title (H2 under the settings layout H1)", () => {
    render(<MessageTemplateLibrary templates={[agencyTemplate, nativeTemplate]} />)
    // The settings layout (`/settings/layout.tsx`) owns the page H1
    // `Configurações`. The library's PageHeader therefore renders as
    // H2 — a section header under the shared layout, not a competing
    // H1. The accessible name still identifies the Mensagens section.
    expect(screen.getByRole("heading", { level: 2, name: /mensagens/i })).toBeInTheDocument()
  })

  it("shows the yellow Criar template action when agency templates exist", () => {
    render(<MessageTemplateLibrary templates={[agencyTemplate, nativeTemplate]} />)
    const createBtn = screen.getByRole("button", { name: /criar template/i })
    expect(createBtn).toBeInTheDocument()
  })

  it("hides the header CTA when there are no agency templates (CTA lives in EmptyState)", () => {
    render(<MessageTemplateLibrary templates={[nativeTemplate]} />)
    // No primary Criar template button in the header area; only the empty-state CTA.
    const createButtons = screen.getAllByRole("button", { name: /criar template/i })
    expect(createButtons).toHaveLength(1)
  })

  it("renders nested Seus templates / Templates Sherdb section headings as H3 under the page-level H2", () => {
    render(<MessageTemplateLibrary templates={[agencyTemplate, nativeTemplate]} />)
    expect(screen.getByRole("heading", { level: 3, name: /seus templates/i })).toBeInTheDocument()
    expect(screen.getByRole("heading", { level: 3, name: /templates sherdb/i })).toBeInTheDocument()
  })
})

describe("MessageTemplateLibrary — list ordering & sections", () => {
  it("shows agency templates before native templates", () => {
    render(<MessageTemplateLibrary templates={[agencyTemplate, nativeTemplate]} />)
    const agencyRow = screen.getByTestId("template-row-a1")
    const nativeRow = screen.getByTestId("template-row-n1")
    // agency row comes before native row in DOM order
    expect(agencyRow.compareDocumentPosition(nativeRow)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    )
  })

  it("native templates carry a Sherdb badge", () => {
    render(<MessageTemplateLibrary templates={[nativeTemplate]} />)
    const nativeRow = screen.getByTestId("template-row-n1")
    expect(nativeRow.querySelector("[data-slot='badge']")).toHaveTextContent(/sherdb/i)
  })

  it("native row shows Duplicar e personalizar action", () => {
    render(<MessageTemplateLibrary templates={[nativeTemplate]} />)
    expect(
      screen.getByRole("button", { name: /duplicar e personalizar/i }),
    ).toBeInTheDocument()
  })

  it("agency row shows edit, duplicate, toggle and delete actions", () => {
    render(<MessageTemplateLibrary templates={[agencyTemplate]} />)
    expect(screen.getByRole("button", { name: /editar/i })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /duplicar/i })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /desativar/i })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /excluir/i })).toBeInTheDocument()
  })
})

describe("MessageTemplateLibrary — empty state", () => {
  it("shows an empty state with CTA when no agency templates exist", () => {
    render(<MessageTemplateLibrary templates={[nativeTemplate]} />)
    expect(
      screen.getByText(/nenhum template próprio ainda/i),
    ).toBeInTheDocument()
  })
})

describe("MessageTemplateLibrary — error state", () => {
  it("renders error message and retry button when loadError is true", () => {
    const onRetry = vi.fn()
    render(
      <MessageTemplateLibrary templates={[]} loadError onRetry={onRetry} />,
    )
    const retryBtn = screen.getByRole("button", { name: /tentar novamente/i })
    expect(retryBtn).toBeInTheDocument()
  })
})

describe("MessageTemplateLibrary — mutations", () => {
  it("duplicate on a native template calls duplicateTemplateAction", async () => {
    const user = userEvent.setup()
    vi.mocked(duplicateTemplateAction).mockResolvedValue({
      ok: true,
      data: { ...agencyTemplate, id: "a-dup" },
    })

    render(<MessageTemplateLibrary templates={[nativeTemplate]} />)
    await user.click(screen.getByRole("button", { name: /duplicar e personalizar/i }))

    await waitFor(() => {
      expect(duplicateTemplateAction).toHaveBeenCalledWith({ templateId: "n1" })
    })
    expect(showQuickSuccess).toHaveBeenCalled()
  })

  it("shows centralized error when duplicate fails", async () => {
    const user = userEvent.setup()
    vi.mocked(duplicateTemplateAction).mockResolvedValue({
      ok: false,
      error: "Falha ao duplicar.",
    })

    render(<MessageTemplateLibrary templates={[nativeTemplate]} />)
    await user.click(screen.getByRole("button", { name: /duplicar e personalizar/i }))

    await waitFor(() => {
      expect(showError).toHaveBeenCalled()
    })
  })

  it("toggle active calls setTemplateActiveAction", async () => {
    const user = userEvent.setup()
    vi.mocked(setTemplateActiveAction).mockResolvedValue({ ok: true, data: true })

    render(<MessageTemplateLibrary templates={[agencyTemplate]} />)
    await user.click(screen.getByRole("button", { name: /desativar/i }))

    await waitFor(() => {
      expect(setTemplateActiveAction).toHaveBeenCalledWith({
        templateId: "a1",
        active: false,
      })
    })
  })

  it("shows reativar for an inactive agency template", () => {
    render(<MessageTemplateLibrary templates={[inactiveAgencyTemplate]} />)
    expect(screen.getByRole("button", { name: /reativar/i })).toBeInTheDocument()
  })

  it("delete calls deleteTemplateAction after confirmation", async () => {
    const user = userEvent.setup()
    vi.mocked(deleteTemplateAction).mockResolvedValue({ ok: true, data: true })

    render(<MessageTemplateLibrary templates={[agencyTemplate]} />)
    await user.click(screen.getByRole("button", { name: /excluir/i }))
    // Confirm in the prompt
    await user.click(screen.getByRole("button", { name: /confirmar exclusão/i }))

    await waitFor(() => {
      expect(deleteTemplateAction).toHaveBeenCalledWith({ templateId: "a1" })
    })
  })
})
