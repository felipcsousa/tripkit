// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { useContext } from "react"
import { render, screen, cleanup, fireEvent } from "@testing-library/react"
import { userEvent } from "@testing-library/user-event"

const { useIsMobileMock } = vi.hoisted(() => ({
  useIsMobileMock: vi.fn(),
}))

vi.mock("@/hooks/use-is-mobile", () => ({
  useIsMobile: () => useIsMobileMock(),
}))

vi.mock("@/components/settings/message-template-editor", () => ({
  MessageTemplateEditor: () => null,
}))

vi.mock("next/navigation", () => ({
  usePathname: () => "/settings/messages",
}))

import {
  SettingsDirtyProvider,
  SettingsDirtyReaderContext,
  useSettingsDirtyState,
} from "../settings-dirty-provider"

function DirtySpy({ id = "probe", dirty }: { id?: string; dirty: boolean }) {
  useSettingsDirtyState(id, dirty)
  return null
}

function Reader() {
  const ctx = useContext(SettingsDirtyReaderContext)
  return <output data-testid="dirty-ids">{ctx?.dirtyIds.join(",")}</output>
}

function SettingsPageWithDirtyEditor() {
  useSettingsDirtyState("message-template-test", true)
  return (
    <div>
      <a href="/settings" data-testid="tab-agency">Agência</a>
      <a href="/settings/messages" data-testid="tab-messages" aria-current="page">
        Mensagens
      </a>
      <a href="https://example.com/out" data-testid="external-link">
        Externo
      </a>
    </div>
  )
}

function SettingsPagePristine() {
  return (
    <div>
      <a href="/settings" data-testid="tab-agency">Agência</a>
      <a href="/settings/messages" data-testid="tab-messages" aria-current="page">
        Mensagens
      </a>
    </div>
  )
}

function IdSwapProbe({ id, dirty }: { id: string; dirty: boolean }) {
  useSettingsDirtyState(id, dirty)
  return null
}

describe("SettingsDirtyProvider — tab navigation interception", () => {
  beforeEach(() => {
    useIsMobileMock.mockReturnValue(false)
    window.history.replaceState({}, "", "/settings/messages")
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it("does not block tab navigation when no dirty source is registered", async () => {
    const user = userEvent.setup()
    render(
      <SettingsDirtyProvider>
        <SettingsPagePristine />
      </SettingsDirtyProvider>,
    )

    const link = screen.getByTestId("tab-agency")
    await user.click(link)

    expect(
      screen.queryByTestId("settings-dirty-discard"),
    ).not.toBeInTheDocument()
  })

  it("blocks a settings tab click exactly once when a dirty message editor is registered", async () => {
    const user = userEvent.setup()
    const assignSpy = vi.fn()
    vi.stubGlobal("location", {
      ...window.location,
      assign: assignSpy,
      origin: window.location.origin,
      pathname: "/settings/messages",
    })

    render(
      <SettingsDirtyProvider>
        <SettingsPageWithDirtyEditor />
      </SettingsDirtyProvider>,
    )

    const link = screen.getByTestId("tab-agency")

    await user.click(link)

    const discard = await screen.findByTestId("settings-dirty-discard")
    const cancel = screen.getByTestId("settings-dirty-cancel")
    expect(discard).toHaveTextContent(/sair sem salvar/i)
    expect(cancel).toHaveTextContent(/continuar editando/i)

    fireEvent.click(discard)
    expect(screen.queryByTestId("settings-dirty-discard")).not.toBeInTheDocument()
    expect(assignSpy).toHaveBeenCalledTimes(1)

    await user.click(link)
    expect(
      screen.queryByTestId("settings-dirty-discard"),
    ).not.toBeInTheDocument()
  })

  it("preserves state and route when the user cancels the dirty dialog", async () => {
    const user = userEvent.setup()
    render(
      <SettingsDirtyProvider>
        <SettingsPageWithDirtyEditor />
      </SettingsDirtyProvider>,
    )

    const link = screen.getByTestId("tab-agency")
    await user.click(link)

    const cancel = await screen.findByTestId("settings-dirty-cancel")
    fireEvent.click(cancel)

    expect(screen.queryByTestId("settings-dirty-discard")).not.toBeInTheDocument()
    await user.click(link)
    expect(
      await screen.findByTestId("settings-dirty-discard"),
    ).toBeInTheDocument()
  })

  it("does not intercept cross-origin anchors or modified clicks", async () => {
    const user = userEvent.setup()
    render(
      <SettingsDirtyProvider>
        <SettingsPageWithDirtyEditor />
      </SettingsDirtyProvider>,
    )

    await user.click(screen.getByTestId("external-link"))
    expect(
      screen.queryByTestId("settings-dirty-discard"),
    ).not.toBeInTheDocument()

    await user.keyboard("{Control>}")
    await user.click(screen.getByTestId("tab-agency"))
    await user.keyboard("{/Control}")
    expect(
      screen.queryByTestId("settings-dirty-discard"),
    ).not.toBeInTheDocument()
  })

  it("attaches a single beforeunload listener only while dirty", () => {
    const addSpy = vi.spyOn(window, "addEventListener")
    const removeSpy = vi.spyOn(window, "removeEventListener")

    const { rerender, unmount } = render(
      <SettingsDirtyProvider>
        <DirtySpy dirty={false} />
      </SettingsDirtyProvider>,
    )

    expect(
      addSpy.mock.calls.filter(([type]) => type === "beforeunload"),
    ).toHaveLength(0)

    rerender(
      <SettingsDirtyProvider>
        <DirtySpy dirty={true} />
      </SettingsDirtyProvider>,
    )
    expect(
      addSpy.mock.calls.filter(([type]) => type === "beforeunload"),
    ).toHaveLength(1)

    unmount()
    expect(
      removeSpy.mock.calls.filter(([type]) => type === "beforeunload"),
    ).toHaveLength(1)
  })
})

describe("useSettingsDirtyState — register, clear, and unmount", () => {
  afterEach(cleanup)

  it("tracks dirty state through transitions and releases on unmount", () => {
    const { rerender } = render(
      <SettingsDirtyProvider>
        <DirtySpy dirty={true} />
        <Reader />
      </SettingsDirtyProvider>,
    )
    expect(screen.getByTestId("dirty-ids")).toHaveTextContent("probe")

    rerender(
      <SettingsDirtyProvider>
        <DirtySpy dirty={false} />
        <Reader />
      </SettingsDirtyProvider>,
    )
    expect(screen.getByTestId("dirty-ids")).toBeEmptyDOMElement()

    rerender(
      <SettingsDirtyProvider>
        <DirtySpy dirty={true} />
        <Reader />
      </SettingsDirtyProvider>,
    )
    expect(screen.getByTestId("dirty-ids")).toHaveTextContent("probe")

    rerender(
      <SettingsDirtyProvider>
        <Reader />
      </SettingsDirtyProvider>,
    )
    expect(screen.getByTestId("dirty-ids")).toBeEmptyDOMElement()
  })

  it("clears the previous id when the registration id changes while dirty", () => {
    function Host({ id }: { id: string }) {
      return (
        <SettingsDirtyProvider>
          <IdSwapProbe id={id} dirty />
          <Reader />
        </SettingsDirtyProvider>
      )
    }

    const { rerender } = render(<Host id="template-a" />)
    expect(screen.getByTestId("dirty-ids")).toHaveTextContent("template-a")

    rerender(<Host id="template-b" />)
    expect(screen.getByTestId("dirty-ids")).toHaveTextContent("template-b")
    expect(screen.getByTestId("dirty-ids")).not.toHaveTextContent("template-a")
  })

  it("keeps multiple dirty sources independent", () => {
    function Dual({
      agencyDirty,
      messageDirty,
    }: {
      agencyDirty: boolean
      messageDirty: boolean
    }) {
      return (
        <SettingsDirtyProvider>
          <DirtySpy id="agency-branding" dirty={agencyDirty} />
          <DirtySpy id="message-template-new" dirty={messageDirty} />
          <Reader />
        </SettingsDirtyProvider>
      )
    }

    const { rerender } = render(<Dual agencyDirty messageDirty={false} />)
    expect(screen.getByTestId("dirty-ids")).toHaveTextContent("agency-branding")
    expect(screen.getByTestId("dirty-ids")).not.toHaveTextContent(
      "message-template-new",
    )

    rerender(<Dual agencyDirty messageDirty />)
    expect(screen.getByTestId("dirty-ids")).toHaveTextContent("agency-branding")
    expect(screen.getByTestId("dirty-ids")).toHaveTextContent(
      "message-template-new",
    )

    rerender(<Dual agencyDirty={false} messageDirty />)
    expect(screen.getByTestId("dirty-ids")).toHaveTextContent(
      "message-template-new",
    )
    expect(screen.getByTestId("dirty-ids")).not.toHaveTextContent(
      "agency-branding",
    )
  })
})
