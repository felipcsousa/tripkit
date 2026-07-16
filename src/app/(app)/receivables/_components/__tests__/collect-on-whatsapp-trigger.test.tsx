// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { formatBRLFromCents } from "@/lib/format"
import { CollectOnWhatsappTrigger } from "../collect-on-whatsapp-trigger"

const capturedProps: Array<Record<string, unknown>> = []

vi.mock("@/components/messaging/whatsapp-composer", () => ({
  WhatsAppComposer: (props: Record<string, unknown>) => {
    capturedProps.push(props)
    const triggerFn = props.trigger as (open: () => void) => React.ReactNode
    return <>{triggerFn(() => {})}</>
  },
}))

afterEach(cleanup)

const baseProps = {
  phone: "(34) 99795-5422",
  travelerName: "Ana Silva",
  tripName: "Lençóis Maranhenses",
  amountCents: 250000,
  dueDate: "2026-08-15",
  installmentId: "i-1",
  position: 3,
}

describe("<CollectOnWhatsappTrigger />", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    capturedProps.length = 0
  })

  it("renders an icon-only ghost button with accessible name Cobrar no WhatsApp", () => {
    render(<CollectOnWhatsappTrigger {...baseProps} />)
    const btn = screen.getByRole("button", { name: "Cobrar no WhatsApp" })
    expect(btn).toBeInTheDocument()
    expect(btn.textContent?.replace(/\s/g, "")).not.toMatch(/CobrarnoWhatsApp/)
  })

  it("respects the 44px mobile touch target floor on compact mode", () => {
    render(<CollectOnWhatsappTrigger {...baseProps} />)
    const btn = screen.getByRole("button", { name: "Cobrar no WhatsApp" })
    expect(btn.className).toMatch(/\bmin-h-11\b/)
    expect(btn.className).toMatch(/\bmin-w-11\b/)
    expect(btn.className).toMatch(/\bmd:size-9\b/)
  })

  it("exposes the label in a tooltip on hover (compact mode)", async () => {
    const user = userEvent.setup()
    render(<CollectOnWhatsappTrigger {...baseProps} />)
    const btn = screen.getByRole("button", { name: "Cobrar no WhatsApp" })
    await user.hover(btn)
    expect(
      await screen.findByText("Cobrar no WhatsApp", {}, { timeout: 2000 }),
    ).toBeInTheDocument()
  })

  it("forwards cobranca context with formatted valor (formatBRLFromCents) and vencimento (formatDate)", () => {
    render(<CollectOnWhatsappTrigger {...baseProps} />)
    expect(capturedProps).toHaveLength(1)
    const forwarded = capturedProps[0]
    const composeContext = forwarded.composeContext as {
      context: string
      phone: string
      values: Record<string, string>
    }
    expect(forwarded.open).toBe(false)
    expect(forwarded.onOpenChange).toBeTypeOf("function")
    expect(composeContext.context).toBe("cobranca")
    expect(composeContext.phone).toBe("(34) 99795-5422")
    expect(composeContext.values.nome).toBe("Ana Silva")
    expect(composeContext.values.viagem).toBe("Lençóis Maranhenses")
    // formatBRLFromCents(250000) — Intl.NumberFormat may emit NBSP; match
    // the canonical function output rather than hardcoding a space variant.
    expect(composeContext.values.valor).toBe(formatBRLFromCents(250000))
    // formatDate("2026-08-15") === "15 ago"
    expect(composeContext.values.vencimento).toBe("15 ago")
  })

  it("passa traveler/trip indefinidos sem fabricar fallback (cta fica bloqueado pelo motor de render)", () => {
    // A spec é explícita: "Dado ausente bloqueia a composição e apresenta
    // orientação clara" / "Variável sem valor bloqueia o CTA". Inventar um
    // fallback textual impediria o `renderTemplateForContext` (modo
    // estrito) de detectar `missing_var` e o usuário enviaria uma
    // mensagem com "Viajante não identificado" literal.
    render(
      <CollectOnWhatsappTrigger
        {...baseProps}
        travelerName={undefined}
        tripName={undefined}
      />,
    )
    expect(capturedProps).toHaveLength(1)
    const forwarded = capturedProps[0] as {
      composeContext: {
        context: string
        phone: string
        values: {
          nome: string | undefined
          viagem: string | undefined
          valor: string
          vencimento: string
        }
      }
    }
    expect(forwarded.composeContext.context).toBe("cobranca")
    // Sem fallback textual: o renderer estrito emite `missing_var` e o
    // compositor bloqueia a abertura do WhatsApp.
    expect(forwarded.composeContext.values.nome).toBeUndefined()
    expect(forwarded.composeContext.values.viagem).toBeUndefined()
    // valor/vencimento continuam formatados (são derivados do
    // installment, não do viajante).
    expect(forwarded.composeContext.values.valor).toBe(formatBRLFromCents(250000))
    expect(forwarded.composeContext.values.vencimento).toBe("15 ago")
  })

  it("passa undefined só para o travelerName (mantém tripName resolvido)", () => {
    render(
      <CollectOnWhatsappTrigger
        {...baseProps}
        travelerName={undefined}
      />,
    )
    const forwarded = capturedProps[0] as {
      composeContext: { values: { nome: string | undefined; viagem: string } }
    }
    expect(forwarded.composeContext.values.nome).toBeUndefined()
    expect(forwarded.composeContext.values.viagem).toBe("Lençóis Maranhenses")
  })

  it("passa undefined só para o tripName (mantém travelerName resolvido)", () => {
    render(
      <CollectOnWhatsappTrigger
        {...baseProps}
        tripName={undefined}
      />,
    )
    const forwarded = capturedProps[0] as {
      composeContext: { values: { nome: string; viagem: string | undefined } }
    }
    expect(forwarded.composeContext.values.nome).toBe("Ana Silva")
    expect(forwarded.composeContext.values.viagem).toBeUndefined()
  })
})
