// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render } from "@testing-library/react"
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
      <Button render={<a href="https://wa.me/5511" target="_blank" rel="noreferrer" />}>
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
