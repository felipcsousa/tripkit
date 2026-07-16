// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, cleanup, waitFor, fireEvent } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"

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
import {
  listTemplatesForContextAction,
  logTemplateComposedAction,
} from "@/domains/messaging/actions"
import type { MessageTemplate, MessageComposeContext } from "@/domains/messaging"

const leadTemplates: MessageTemplate[] = [
  {
    id: "t1",
    name: "Boas-vindas",
    description: "Primeiro contato com o lead.",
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
  {
    id: "t2",
    name: "Confirmação",
    description: null,
    category: "inscricao",
    channel: "whatsapp",
    context: "lead",
    body: "Oi {{nome}}! Confirmando interesse em {{viagem}}.",
    variables: [
      { name: "nome", type: "string" },
      { name: "viagem", type: "string" },
    ],
    sortOrder: 20,
    status: "published",
    isSystem: true,
  },
]

const leadContext: MessageComposeContext = {
  context: "lead",
  phone: "(11) 99999-8888",
  values: { nome: "Maria", viagem: "Patagônia 2026" },
}

beforeEach(() => {
  useIsMobileMock.mockReturnValue(false)
  vi.clearAllMocks()
})

afterEach(() => cleanup())

/* ---------- Helpers ---------- */

function renderComposer(overrides?: Partial<React.ComponentProps<typeof WhatsAppComposer>>) {
  return render(
    <WhatsAppComposer
      composeContext={leadContext}
      open
      onOpenChange={() => {}}
      {...overrides}
    />,
  )
}

async function waitForLoaded() {
  await waitFor(() => {
    expect(screen.getByRole("button", { name: /boas-vindas/i })).toBeInTheDocument()
  })
}

/* ---------- Fetch & loading ---------- */

describe("WhatsAppComposer — fetch lifecycle", () => {
  it("fetches templates for the context on first open", async () => {
    vi.mocked(listTemplatesForContextAction).mockResolvedValue({
      ok: true,
      data: leadTemplates,
    })
    renderComposer()
    await waitFor(() => {
      expect(listTemplatesForContextAction).toHaveBeenCalledWith({ context: "lead" })
    })
  })

  it("fetches templates only once (caches across reopens)", async () => {
    vi.mocked(listTemplatesForContextAction).mockResolvedValue({
      ok: true,
      data: leadTemplates,
    })
    const { rerender } = renderComposer()
    await waitForLoaded()

    // Close + reopen
    rerender(
      <WhatsAppComposer
        composeContext={leadContext}
        open={false}
        onOpenChange={() => {}}
      />,
    )
    rerender(
      <WhatsAppComposer
        composeContext={leadContext}
        open
        onOpenChange={() => {}}
      />,
    )

    expect(listTemplatesForContextAction).toHaveBeenCalledTimes(1)
  })

  it("shows retry button on error and retries on click", async () => {
    vi.mocked(listTemplatesForContextAction)
      .mockResolvedValueOnce({ ok: false, error: "Falha." })
      .mockResolvedValueOnce({ ok: true, data: leadTemplates })

    renderComposer()
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /tentar novamente/i })).toBeInTheDocument()
    })

    fireEvent.click(screen.getByRole("button", { name: /tentar novamente/i }))

    await waitForLoaded()
    expect(listTemplatesForContextAction).toHaveBeenCalledTimes(2)
  })
})

/* ---------- Template list ---------- */

describe("WhatsAppComposer — template list", () => {
  it("shows only templates received for the context", async () => {
    vi.mocked(listTemplatesForContextAction).mockResolvedValue({
      ok: true,
      data: leadTemplates,
    })
    renderComposer()
    await waitForLoaded()
    expect(screen.getByText("Boas-vindas")).toBeInTheDocument()
    expect(screen.getByText("Confirmação")).toBeInTheDocument()
  })

  it("shows empty state when no templates exist", async () => {
    vi.mocked(listTemplatesForContextAction).mockResolvedValue({
      ok: true,
      data: [],
    })
    renderComposer()
    await waitFor(() => {
      expect(screen.getByText(/nenhum template disponível/i)).toBeInTheDocument()
    })
  })
})

/* ---------- Selection & rendering ---------- */

describe("WhatsAppComposer — selection & rendering", () => {
  it("selecting a template fills the textarea with rendered text", async () => {
    const user = userEvent.setup()
    vi.mocked(listTemplatesForContextAction).mockResolvedValue({
      ok: true,
      data: leadTemplates,
    })
    renderComposer()
    await waitForLoaded()

    await user.click(screen.getByRole("button", { name: /boas-vindas/i }))

    const textarea = screen.getByRole("textbox", { name: /mensagem/i })
    expect(textarea).toHaveValue("Olá Maria, bem-vindo à Patagônia 2026!")
  })

  it("editing the textarea does not alter the template object", async () => {
    const user = userEvent.setup()
    vi.mocked(listTemplatesForContextAction).mockResolvedValue({
      ok: true,
      data: leadTemplates,
    })
    renderComposer()
    await waitForLoaded()

    await user.click(screen.getByRole("button", { name: /boas-vindas/i }))
    const textarea = screen.getByRole("textbox", { name: /mensagem/i })
    await user.clear(textarea)
    await user.type(textarea, "Texto editado manualmente")

    expect(textarea).toHaveValue("Texto editado manualmente")
    // The template list still shows original names
    expect(screen.getByText("Boas-vindas")).toBeInTheDocument()
  })
})

/* ---------- Começar sem template ---------- */

describe("WhatsAppComposer — Começar sem template", () => {
  it("clicking Começar sem template clears the textarea", async () => {
    const user = userEvent.setup()
    vi.mocked(listTemplatesForContextAction).mockResolvedValue({
      ok: true,
      data: leadTemplates,
    })
    renderComposer()
    await waitForLoaded()

    // Select a template first
    await user.click(screen.getByRole("button", { name: /boas-vindas/i }))
    expect(screen.getByRole("textbox", { name: /mensagem/i })).not.toHaveValue("")

    // Then click Começar sem template
    await user.click(screen.getByRole("button", { name: /começar sem template/i }))
    expect(screen.getByRole("textbox", { name: /mensagem/i })).toHaveValue("")
  })
})

/* ---------- CTA blocking ---------- */

describe("WhatsAppComposer — CTA validation", () => {
  it("disables CTA when textarea is empty after Começar sem template", async () => {
    const user = userEvent.setup()
    vi.mocked(listTemplatesForContextAction).mockResolvedValue({
      ok: true,
      data: leadTemplates,
    })
    renderComposer()
    await waitForLoaded()

    // Clear text via Começar sem template
    await user.click(screen.getByRole("button", { name: /começar sem template/i }))
    const cta = screen.getByRole("button", { name: /abrir no whatsapp/i })
    expect(cta).toBeDisabled()
  })

  it("shows guidance hint (not error) when textarea is empty", async () => {
    const user = userEvent.setup()
    vi.mocked(listTemplatesForContextAction).mockResolvedValue({
      ok: true,
      data: leadTemplates,
    })
    renderComposer()
    await waitForLoaded()

    await user.click(screen.getByRole("button", { name: /começar sem template/i }))

    // The empty-state hint uses muted-foreground (guidance), not
    // destructive (error). It also should NOT carry role="alert" — it's
    // informational, not an interruption-worthy error.
    const hint = screen.getByText(/digite uma mensagem para abrir no whatsapp/i)
    expect(hint).toBeInTheDocument()
    expect(hint).not.toHaveAttribute("role", "alert")
    expect(hint.className).toMatch(/text-muted-foreground/)
    expect(hint.className).not.toMatch(/text-destructive/)
  })

  it("disables CTA when phone is invalid", async () => {
    const user = userEvent.setup()
    vi.mocked(listTemplatesForContextAction).mockResolvedValue({
      ok: true,
      data: leadTemplates,
    })
    renderComposer({
      composeContext: { ...leadContext, phone: "123" },
    })
    await waitForLoaded()

    await user.click(screen.getByRole("button", { name: /boas-vindas/i }))
    const cta = screen.getByRole("button", { name: /abrir no whatsapp/i })
    expect(cta).toBeDisabled()
    expect(screen.getByRole("alert")).toHaveTextContent(/telefone válido/i)
  })

  it("disables CTA when text exceeds 4096 characters", async () => {
    vi.mocked(listTemplatesForContextAction).mockResolvedValue({
      ok: true,
      data: leadTemplates,
    })
    renderComposer()
    await waitForLoaded()

    // Start without template and set a long message via fireEvent (fast)
    fireEvent.click(screen.getByRole("button", { name: /começar sem template/i }))
    const textarea = screen.getByRole("textbox", { name: /mensagem/i })
    fireEvent.change(textarea, { target: { value: "a".repeat(4097) } })

    const cta = screen.getByRole("button", { name: /abrir no whatsapp/i })
    expect(cta).toBeDisabled()
  })

  it("disables CTA and shows alert when text contains a residual {{placeholder}}", async () => {
    vi.mocked(listTemplatesForContextAction).mockResolvedValue({
      ok: true,
      data: leadTemplates,
    })
    renderComposer()
    await waitForLoaded()

    // User pastes/types a message that still has a residual token. This is
    // the case the editor cannot catch (the user edits after pre-fill),
    // so the composer must block the CTA here.
    fireEvent.click(screen.getByRole("button", { name: /começar sem template/i }))
    const textarea = screen.getByRole("textbox", { name: /mensagem/i })
    fireEvent.change(textarea, {
      target: { value: "Olá {{nome}}, confirmando sua viagem!" },
    })

    const cta = screen.getByRole("button", { name: /abrir no whatsapp/i })
    expect(cta).toBeDisabled()
    expect(screen.getByRole("alert")).toHaveTextContent(
      /variáveis não resolvidas/i,
    )
  })

  it("enables CTA and renders wa.me link when valid", async () => {
    vi.mocked(listTemplatesForContextAction).mockResolvedValue({
      ok: true,
      data: leadTemplates,
    })
    renderComposer()
    await waitForLoaded()

    // Auto-select: first template should be pre-selected
    await waitFor(() => {
      const cta = screen.getByRole("button", { name: /abrir no whatsapp/i })
      expect(cta).not.toBeDisabled()
    })

    const link = document.querySelector("a[href*='wa.me']")
    expect(link).not.toBeNull()
    expect((link as HTMLAnchorElement).getAttribute("href")).toContain("wa.me/5511999998888")
  })
})

/* ---------- Telemetry ---------- */

describe("WhatsAppComposer — telemetry", () => {
  it("fires telemetry with templateId (no PII) on compose click", async () => {
    vi.mocked(listTemplatesForContextAction).mockResolvedValue({
      ok: true,
      data: leadTemplates,
    })
    renderComposer()
    await waitForLoaded()

    // Auto-selected first template; click the link
    const link = document.querySelector("a[href*='wa.me']") as HTMLAnchorElement
    expect(link).not.toBeNull()
    fireEvent.click(link)

    expect(logTemplateComposedAction).toHaveBeenCalledWith({
      templateId: "t1",
      channel: "whatsapp",
      context: "lead",
      isSystem: true,
    })
  })

  it("does not fire telemetry when no template is selected", async () => {
    const user = userEvent.setup()
    vi.mocked(listTemplatesForContextAction).mockResolvedValue({
      ok: true,
      data: leadTemplates,
    })
    renderComposer()
    await waitForLoaded()

    // Start without template and type a message
    await user.click(screen.getByRole("button", { name: /começar sem template/i }))
    const textarea = screen.getByRole("textbox", { name: /mensagem/i })
    await user.type(textarea, "Mensagem livre")

    const link = document.querySelector("a[href*='wa.me']") as HTMLAnchorElement
    if (link) fireEvent.click(link)

    expect(logTemplateComposedAction).not.toHaveBeenCalled()
  })
})

/* ---------- Footer & design rules ---------- */

describe("WhatsAppComposer — design rules", () => {
  it("footer has no editorial hairline separator (border-border-hairline)", async () => {
    vi.mocked(listTemplatesForContextAction).mockResolvedValue({
      ok: true,
      data: leadTemplates,
    })
    renderComposer()
    await waitForLoaded()

    const footer = document.querySelector("[data-slot='responsive-surface-footer']")
    expect(footer).not.toBeNull()
    // The design forbids the editorial hairline (`border-border-hairline`)
    // on action footers; the footer's own structural `border-border` chrome
    // is owned by the ResponsiveSurface primitive and is not in scope.
    expect(footer!.className).not.toMatch(/border-border-hairline/)
  })

  it("does not repeat uppercase tracking eyebrows", async () => {
    vi.mocked(listTemplatesForContextAction).mockResolvedValue({
      ok: true,
      data: leadTemplates,
    })
    renderComposer()
    await waitForLoaded()

    // The composer should not use multiple uppercase tracked eyebrows
    const eyebrows = document.querySelectorAll(
      ".uppercase.tracking-\\[0\\.2em\\], .uppercase.tracking-wide"
    )
    // At most zero — the design says "no repeated uppercase"
    expect(eyebrows.length).toBe(0)
  })
})

/* ---------- ResponsiveSurface routing ---------- */

describe("WhatsAppComposer — ResponsiveSurface", () => {
  it("routes through ResponsiveSurface (desktop = right sheet)", () => {
    useIsMobileMock.mockReturnValue(false)
    vi.mocked(listTemplatesForContextAction).mockResolvedValue({
      ok: true,
      data: leadTemplates,
    })
    renderComposer()
    const wrapper = document.querySelector("[data-slot='responsive-surface']")
    expect(wrapper).not.toBeNull()
    expect(wrapper!.getAttribute("data-side")).toBe("right")
  })

  it("routes through ResponsiveSurface (mobile = bottom sheet)", () => {
    useIsMobileMock.mockReturnValue(true)
    vi.mocked(listTemplatesForContextAction).mockResolvedValue({
      ok: true,
      data: leadTemplates,
    })
    renderComposer()
    const wrapper = document.querySelector("[data-slot='responsive-surface']")
    expect(wrapper).not.toBeNull()
    expect(wrapper!.getAttribute("data-side")).toBe("bottom")
  })
})
