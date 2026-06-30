// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest"

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    const err = new Error(`NEXT_REDIRECT:${url}`)
    throw err
  },
}))

import GruposPage from "../grupos/page"
import RecebimentosPage from "../recebimentos/page"
import ConfiguracoesPage from "../configuracoes/page"

async function redirectTarget(Page: () => Promise<unknown> | unknown): Promise<string | null> {
  try {
    await Page()
    return null
  } catch (e) {
    const msg = (e as Error).message
    return msg.startsWith("NEXT_REDIRECT:") ? msg.slice("NEXT_REDIRECT:".length) : null
  }
}

describe("legacy 'Em breve.' routes redirect to their real counterparts", () => {
  it("/grupos redirects to /trips", async () => {
    expect(await redirectTarget(GruposPage)).toBe("/trips")
  })

  it("/recebimentos redirects to /receivables", async () => {
    expect(await redirectTarget(RecebimentosPage)).toBe("/receivables")
  })

  it("/configuracoes redirects to /settings/agency", async () => {
    expect(await redirectTarget(ConfiguracoesPage)).toBe("/settings/agency")
  })
})