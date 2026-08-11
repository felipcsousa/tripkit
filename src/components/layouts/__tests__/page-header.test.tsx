// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest"
import { render, cleanup } from "@testing-library/react"
import { PageHeader } from "../page-header"

afterEach(cleanup)

describe("PageHeader editorial mode", () => {
  it("renders default chrome title by default", () => {
    const { getByRole } = render(<PageHeader title="Viagens" />)
    const h1 = getByRole("heading", { level: 1 })
    expect(h1.className).toContain("text-2xl")
    expect(h1.className).toContain("font-semibold")
    expect(h1.className).not.toContain("font-display")
  })

  it("renders editorial title when editorial prop is true", () => {
    const { getByRole } = render(<PageHeader title="Recebíveis" editorial />)
    const h1 = getByRole("heading", { level: 1 })
    expect(h1.className).toContain("text-5xl")
    expect(h1.className).toContain("font-display")
    expect(h1.className).toContain("font-normal")
  })

  it("editorial title uses Fraunces via font-display class", () => {
    const { getByRole } = render(<PageHeader title="Bom dia." editorial />)
    expect(getByRole("heading", { level: 1 }).className).toContain("font-display")
  })
})

describe("PageHeader section scale", () => {
  it("renders a smaller, non-editorial section header by default (H2 under the layout H1)", () => {
    // Contract: when a screen sits under a layout-owned H1 (e.g.
    // `/settings` owns `Configurações`), the child PageHeader uses
    // `scale="section"` and `as="h2"`. The child title must NOT
    // compete with the editorial H1 — it must drop Fraunces and the
    // display weight while still being a real, accessible H2.
    const { getByRole } = render(
      <PageHeader
        as="h2"
        scale="section"
        title="Mensagens"
        description="Templates de WhatsApp para captação e cobrança."
      />,
    )
    const heading = getByRole("heading", { level: 2, name: /mensagens/i })
    expect(heading).toBeInTheDocument()
    expect(heading.className).toContain("text-base")
    expect(heading.className).toContain("font-semibold")
    expect(heading.className).not.toContain("text-5xl")
    expect(heading.className).not.toContain("font-display")
    expect(heading.className).not.toContain("text-2xl")
  })

  it("section scale renders as H1 when explicitly requested (semantics independent of scale)", () => {
    // `as` controls the heading tag, `scale` controls the visual
    // weight. A page-level H1 can opt into the smaller section
    // weight without losing H1 semantics — uncommon, but the API
    // must not force a level swap just because the caller wants the
    // smaller weight.
    const { getByRole } = render(
      <PageHeader scale="section" title="Notas internas" />,
    )
    const heading = getByRole("heading", { level: 1, name: /notas internas/i })
    expect(heading).toBeInTheDocument()
    expect(heading.className).toContain("text-base")
    expect(heading.className).not.toContain("text-5xl")
    expect(heading.className).not.toContain("text-2xl")
  })

  it("default scale keeps the chrome page-level behavior unchanged", () => {
    // Regression guard for the new `scale` prop: omitting it must
    // not regress any existing PageHeader consumer (dashboard,
    // travelers, receivables, trips, customer-detail-view).
    const chrome = render(<PageHeader title="Viagens" />)
    const h1 = chrome.getByRole("heading", { level: 1 })
    expect(h1.className).toContain("text-2xl")
    expect(h1.className).not.toContain("text-base")
  })

  it("default scale keeps the editorial page-level behavior unchanged", () => {
    const editorial = render(<PageHeader title="Recebíveis" editorial />)
    const h1 = editorial.getByRole("heading", { level: 1 })
    expect(h1.className).toContain("text-5xl")
    expect(h1.className).toContain("font-display")
    expect(h1.className).not.toContain("text-base")
  })

  it("section scale preserves description rendering (independent of title scale)", () => {
    // The section header still owns a description slot; copy stays
    // intact so settings child screens can describe their surface
    // without losing the muted helper text.
    const { getByText } = render(
      <PageHeader
        as="h2"
        scale="section"
        title="Mensagens"
        description="Templates de WhatsApp para captação e cobrança."
      />,
    )
    expect(
      getByText(/templates de whatsapp para captação e cobrança/i),
    ).toBeInTheDocument()
  })
})

describe("PageHeader description slot", () => {
  it("wraps description in a div (not a p) so block-level children are valid HTML (regression: dogfood 2026-07-16 hydration)", () => {
    // The /travelers/[id] page passes CustomerNextActionBlock (which
    // renders an InsightCallout <aside>) as the description. Wrapping
    // block-level content in <p> produces invalid HTML and a React
    // hydration error. Use a block-level <aside> as a probe.
    const { getByTestId } = render(
      <PageHeader
        title="Raquel"
        description={<aside data-testid="block-desc">Atenção</aside>}
      />,
    )
    const block = getByTestId("block-desc")
    expect(block.parentElement?.tagName).toBe("DIV")
    expect(block.parentElement?.tagName).not.toBe("P")
  })

  it("still renders description styling on the wrapper div", () => {
    // The same wrapping class list (`mt-1 text-sm text-muted-foreground
    // max-w-2xl`) used to live on `<p>`; after the wrapper switches to
    // `<div>` it must still live on the immediate parent of the
    // description content so visual rendering doesn't regress.
    const { getByTestId } = render(
      <PageHeader
        title="Recebíveis"
        description={<span data-testid="desc-probe">Acompanhe os pagamentos.</span>}
      />,
    )
    const probe = getByTestId("desc-probe")
    const wrapper = probe.parentElement
    expect(wrapper?.tagName).toBe("DIV")
    expect(wrapper?.className ?? "").toContain("mt-1")
    expect(wrapper?.className ?? "").toContain("text-sm")
    expect(wrapper?.className ?? "").toContain("text-muted-foreground")
    expect(wrapper?.className ?? "").toContain("max-w-2xl")
  })
})
