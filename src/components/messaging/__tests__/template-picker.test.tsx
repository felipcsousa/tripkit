// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, fireEvent, cleanup } from "@testing-library/react"

vi.mock("@/hooks/use-is-mobile", () => ({
  useIsMobile: () => false,
}))
vi.mock("@/domains/messaging/actions", () => ({
  logTemplateComposedAction: vi.fn(),
}))

import { TemplatePicker, type TemplatePickerState } from "../template-picker"
import type { MessageTemplate } from "@/domains/messaging"
import { logTemplateComposedAction } from "@/domains/messaging/actions"

const templates: MessageTemplate[] = [
  {
    id: "t1",
    name: "Confirmação de inscrição",
    description: "Confirmar o interesse na viagem.",
    category: "inscricao",
    channel: "whatsapp",
    body: "Olá {{nome}}! Recebemos sua inscrição para {{destino}}.",
    variables: [
      { name: "nome", type: "string" },
      { name: "destino", type: "string" },
    ],
    sortOrder: 10,
    status: "published",
    isSystem: true,
  },
]

function loadedState(t: MessageTemplate[] = templates): TemplatePickerState {
  return { status: "loaded", templates: t }
}

interface RenderPickerOverrides {
  state?: TemplatePickerState
  open?: boolean
  onOpenChange?: (open: boolean) => void
  values?: Record<string, unknown>
  phone?: string
  contactFirstName?: string
  onRetry?: () => void
}

function renderPicker(overrides: RenderPickerOverrides = {}) {
  return render(
    <TemplatePicker
      state={loadedState()}
      open
      onOpenChange={() => {}}
      values={{ nome: "Maria", destino: "Paris" }}
      phone="(11) 99999-8888"
      contactFirstName="Maria"
      onRetry={() => {}}
      {...overrides}
    />
  )
}

describe("TemplatePicker", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    cleanup()
  })

  it("renderiza os modelos e pré-visualiza o primeiro selecionado", () => {
    renderPicker()
    expect(screen.getByText("Confirmação de inscrição")).toBeInTheDocument()
    // primeiro template é auto-selecionado → preview renderizado
    expect(screen.getByText(/Recebemos sua inscrição para Paris/)).toBeInTheDocument()
  })

  it("selecionado implicitamente pelo id: aria-selected=true no primeiro template", () => {
    renderPicker()
    const firstOption = screen.getByRole("option")
    expect(firstOption).toHaveAttribute("aria-selected", "true")
  })

  it("mostra o CTA Abrir no WhatsApp como link wa.me quando o phone é válido", () => {
    renderPicker()
    const link = document.querySelector('a[href*="wa.me"]')
    expect(link).not.toBeNull()
    expect((link as HTMLAnchorElement).getAttribute("href")).toContain("wa.me/5511999998888")
  })

  it("desabilita o CTA e mostra aviso quando o phone é inválido", () => {
    renderPicker({ phone: "123" })
    expect(document.querySelector('a[href*="wa.me"]')).toBeNull()
    expect(screen.getByRole("alert")).toHaveTextContent(/telefone válido/i)
    // The disabled branch renders a real <button disabled> (not a span),
    // so the disabled property is semantic and focusable-by-spec-exclusion.
    expect(
      screen.getByText("Abrir no WhatsApp").closest("button")
    ).toHaveProperty("disabled", true)
  })

  it("emite telemetria ao clicar em Abrir no WhatsApp", () => {
    renderPicker()
    const link = document.querySelector('a[href*="wa.me"]') as HTMLAnchorElement
    fireEvent.click(link)
    expect(logTemplateComposedAction).toHaveBeenCalledWith({
      templateId: "t1",
      channel: "whatsapp",
    })
  })

  it("mostra estado vazio quando não há modelos", () => {
    renderPicker({ state: loadedState([]) })
    expect(
      screen.getByText("Sua agência ainda não publicou modelos de mensagem.")
    ).toBeInTheDocument()
    expect(screen.queryByText("Confirmação de inscrição")).not.toBeInTheDocument()
  })

  // Single-surface-mount contract: the picker's ResponsiveSurface must
  // not unmount across `state.status` transitions. The side decision
  // ResponsiveSurface makes has to apply once per drawer lifecycle, not
  // be re-decided on every state transition — otherwise the IA
  // (mobile = bottom, desktop = right) is at the mercy of the data
  // loader's race.
  //
  // Discriminator: capture the wrapper DOM node identity before and
  // after a state transition. If the wrapper unmounts on
  // `loaded → loading`, the two are distinct DOM nodes. The contract
  // requires the same wrapper to persist across the transition; only
  // the body / footer swap.
  it("keeps the same ResponsiveSurface wrapper across state transitions (single mount)", () => {
    const { rerender } = renderPicker({ state: loadedState() })
    const firstWrapper = document.body.querySelector(
      "[data-slot='responsive-surface']",
    )
    expect(firstWrapper).not.toBeNull()

    rerender(
      <TemplatePicker
        state={{ status: "loading" }}
        open
        onOpenChange={() => {}}
        values={{ nome: "Maria", destino: "Paris" }}
        phone="(11) 99999-8888"
        onRetry={() => {}}
      />
    )
    const secondWrapper = document.body.querySelector(
      "[data-slot='responsive-surface']",
    )
    // Identity check — the wrapper DOM node survives the state flip.
    expect(secondWrapper).toBe(firstWrapper)

    rerender(
      <TemplatePicker
        state={{ status: "error", error: "x" }}
        open
        onOpenChange={() => {}}
        values={{ nome: "Maria", destino: "Paris" }}
        phone="(11) 99999-8888"
        onRetry={() => {}}
      />
    )
    const thirdWrapper = document.body.querySelector(
      "[data-slot='responsive-surface']",
    )
    expect(thirdWrapper).toBe(firstWrapper)
  })

  it("mostra estado de erro com mensagem estática e botão Tentar novamente", () => {
    // Defense-in-depth: even if the server-side action receives a non-
    // sanitized message in the future, the picker renders a static
    // localized copy and ignores the `error` field. The server-side
    // allowlist in `STATIC_ERRORS` is the primary defense.
    const errorMsg = "internal postgres error \"permission denied\" (server leak)"
    const onRetry = vi.fn()
    renderPicker({
      state: { status: "error", error: errorMsg },
      onRetry,
    })
    expect(
      screen.getByText(
        "Não foi possível carregar os modelos. Tente novamente em alguns instantes."
      )
    ).toBeInTheDocument()
    expect(screen.queryByText(errorMsg)).not.toBeInTheDocument()
    fireEvent.click(screen.getByText("Tentar novamente"))
    expect(onRetry).toHaveBeenCalledOnce()
  })
})
