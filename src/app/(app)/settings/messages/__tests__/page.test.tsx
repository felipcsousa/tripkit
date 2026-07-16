// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`)
  },
}))

vi.mock("@/domains/_shared/current-agency", () => ({
  getCurrentAgencyId: vi.fn(),
}))

vi.mock("@/domains/messaging/actions", () => ({
  listManageableTemplatesAction: vi.fn(),
}))

vi.mock("@/components/settings/message-template-library", () => ({
  MessageTemplateLibrary: vi.fn(({ templates, loadError }) => (
    <div data-testid="library-stub" data-error={loadError ? "true" : undefined}>
      {templates.length} templates
    </div>
  )),
}))

import SettingsMessagesPage from "../page"
import { getCurrentAgencyId } from "@/domains/_shared/current-agency"
import { listManageableTemplatesAction } from "@/domains/messaging/actions"
import type { MessageTemplate } from "@/domains/messaging"

const templateFixture: MessageTemplate = {
  id: "t1",
  name: "Test",
  description: null,
  category: "test",
  channel: "whatsapp",
  context: "lead",
  body: "Oi {{nome}}",
  variables: [{ name: "nome", type: "string" }],
  sortOrder: 0,
  status: "published",
  isSystem: true,
}

beforeEach(() => {
  vi.clearAllMocks()
})

afterEach(() => cleanup())

describe("SettingsMessagesPage", () => {
  it("renders the library with templates when authenticated and loaded", async () => {
    vi.mocked(getCurrentAgencyId).mockResolvedValue("agency-1")
    vi.mocked(listManageableTemplatesAction).mockResolvedValue({
      ok: true,
      data: [templateFixture],
    })

    const ui = await SettingsMessagesPage()
    render(ui)

    expect(screen.getByTestId("library-stub")).toHaveTextContent("1 templates")
    expect(screen.getByTestId("library-stub")).not.toHaveAttribute("data-error")
  })

  it("passes loadError when the action fails", async () => {
    vi.mocked(getCurrentAgencyId).mockResolvedValue("agency-1")
    vi.mocked(listManageableTemplatesAction).mockResolvedValue({
      ok: false,
      error: "Falha.",
    })

    const ui = await SettingsMessagesPage()
    render(ui)

    expect(screen.getByTestId("library-stub")).toHaveAttribute("data-error", "true")
  })

  it("redirects to /login when unauthenticated", async () => {
    vi.mocked(getCurrentAgencyId).mockResolvedValue(null)

    await expect(SettingsMessagesPage()).rejects.toThrow("NEXT_REDIRECT:/login")
  })
})
