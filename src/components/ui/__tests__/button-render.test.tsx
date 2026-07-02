// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { reset as resetBaseUiErrors } from "@base-ui/utils/error"

describe("Button render prop base-ui warning regression", () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    resetBaseUiErrors()
  })

  afterEach(() => {
    consoleErrorSpy.mockRestore()
  })

  it("does not emit base-ui 'nativeButton' warning when rendered as a Link", async () => {
    const { unmount } = render(
      <Button size="lg" render={<Link href="/trips/new" />}>
        Criar viagem
      </Button>
    )
    await new Promise((r) => setTimeout(r, 50))
    unmount()

    const baseUiWarnings = consoleErrorSpy.mock.calls.filter((args: unknown[]) =>
      args.some((arg: unknown) => typeof arg === "string" && arg.includes("nativeButton"))
    )

    expect(baseUiWarnings).toEqual([])
  })

  it("does not emit base-ui 'nativeButton' warning when rendered as an anchor", async () => {
    const { unmount } = render(
      <Button render={<a href="https://wa.me/5511" target="_blank" rel="noopener noreferrer" />}>
        WhatsApp
      </Button>
    )
    await new Promise((r) => setTimeout(r, 50))
    unmount()

    const baseUiWarnings = consoleErrorSpy.mock.calls.filter((args: unknown[]) =>
      args.some((arg: unknown) => typeof arg === "string" && arg.includes("nativeButton"))
    )

    expect(baseUiWarnings).toEqual([])
  })
})

describe("Button contract", () => {
  afterEach(cleanup)

  it("uses touch-first default sizing and semantic primary state classes", () => {
    render(<Button>Salvar</Button>)
    const button = screen.getByRole("button", { name: "Salvar" })
    const className = button.className
    expect(className).toContain("h-11")
    expect(className).toContain("bg-primary")
    expect(className).toContain("hover:bg-primary-hover")
    expect(className).toContain("active:bg-primary-active")
  })

  it("uses explicit compact sizing for sm", () => {
    render(<Button size="sm">Editar</Button>)
    const button = screen.getByRole("button", { name: "Editar" })
    const className = button.className
    expect(className).toContain("h-9")
    expect(className).toContain("gap-1")
  })

  it("uses explicit compact sizing for icon-sm", () => {
    render(
      <Button size="icon-sm" aria-label="Remover">
        <span aria-hidden="true" />
      </Button>
    )
    const button = screen.getByRole("button", { name: "Remover" })
    expect(button.className).toContain("size-9")
  })

  it("renders destructive variant with soft (translucent) styling", () => {
    render(<Button variant="destructive">Excluir viagem</Button>)
    const button = screen.getByRole("button", { name: "Excluir viagem" })
    expect(button.className).toContain("bg-destructive/10")
    expect(button.className).toContain("text-destructive")
  })

  it("renders destructive-solid variant with solid (opaque) styling", () => {
    render(<Button variant="destructive-solid">Confirmar exclusão</Button>)
    const button = screen.getByRole("button", { name: "Confirmar exclusão" })
    expect(button.className).toContain("bg-destructive")
    expect(button.className).toContain("text-destructive-foreground")
    expect(button.className).toContain("hover:bg-destructive/90")
  })
})
