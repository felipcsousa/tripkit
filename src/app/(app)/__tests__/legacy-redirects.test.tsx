// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest"

const redirectMock = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`)
})
const permanentRedirectMock = vi.fn((url: string) => {
  throw new Error(`NEXT_PERMANENT_REDIRECT:${url}`)
})

vi.mock("next/navigation", () => ({
  redirect: (url: string) => redirectMock(url),
  permanentRedirect: (url: string) => permanentRedirectMock(url),
}))

import GruposPage from "../grupos/page"
import SettingsAgencyPage from "../settings/agency/page"
import RecebimentosPage from "../recebimentos/page"
import ConfiguracoesPage from "../configuracoes/page"

async function redirectTarget(
  Page: () => Promise<unknown> | unknown,
  prefix: "NEXT_REDIRECT:" | "NEXT_PERMANENT_REDIRECT:",
): Promise<string | null> {
  try {
    await Page()
    return null
  } catch (e) {
    const msg = (e as Error).message
    return msg.startsWith(prefix) ? msg.slice(prefix.length) : null
  }
}

describe("legacy 'Em breve.' routes redirect to their real counterparts", () => {
  it("/grupos redirects to /trips", async () => {
    expect(await redirectTarget(GruposPage, "NEXT_REDIRECT:")).toBe("/trips")
  })

  it("/recebimentos redirects to /receivables", async () => {
    expect(await redirectTarget(RecebimentosPage, "NEXT_REDIRECT:")).toBe("/receivables")
  })

  it("/settings/agency permanently redirects to /settings", async () => {
    redirectMock.mockClear()
    permanentRedirectMock.mockClear()

    expect(await redirectTarget(SettingsAgencyPage, "NEXT_PERMANENT_REDIRECT:")).toBe("/settings")
    expect(permanentRedirectMock).toHaveBeenCalledWith("/settings")
    expect(redirectMock).not.toHaveBeenCalled()
  })

  it("/configuracoes permanently redirects to /settings", async () => {
    redirectMock.mockClear()
    permanentRedirectMock.mockClear()

    expect(await redirectTarget(ConfiguracoesPage, "NEXT_PERMANENT_REDIRECT:")).toBe("/settings")
    expect(permanentRedirectMock).toHaveBeenCalledWith("/settings")
    expect(redirectMock).not.toHaveBeenCalled()
  })
})
