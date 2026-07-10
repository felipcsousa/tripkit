// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest"
import { render, cleanup, fireEvent } from "@testing-library/react"
import {
  useUnsavedChangesGuard,
  CONFIRM_MESSAGE,
} from "../use-unsaved-changes-guard"

function Harness({ isDirty }: { isDirty: boolean }) {
  useUnsavedChangesGuard(isDirty)
  return (
    <div>
      <a href="/dashboard">Dashboard</a>
      <a href="#section">Hash only</a>
      <a href="/dashboard" target="_blank" rel="noreferrer">
        New tab
      </a>
      <a href="https://example.com/external">External</a>
      <a href="/settings">Same path later</a>
    </div>
  )
}

describe("useUnsavedChangesGuard", () => {
  beforeEach(() => {
    // jsdom default location is about:blank; pin a same-origin path
    window.history.replaceState({}, "", "/settings")
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it("registers beforeunload prevention when dirty", () => {
    render(<Harness isDirty={true} />)

    const event = new Event("beforeunload", { cancelable: true })
    const preventDefault = vi.spyOn(event, "preventDefault")
    window.dispatchEvent(event)

    expect(preventDefault).toHaveBeenCalled()
  })

  it("does not block unload when pristine", () => {
    render(<Harness isDirty={false} />)

    const event = new Event("beforeunload", { cancelable: true })
    const preventDefault = vi.spyOn(event, "preventDefault")
    window.dispatchEvent(event)

    expect(preventDefault).not.toHaveBeenCalled()
  })

  it("when dirty, canceling confirm prevents anchor navigation", () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(false)
    render(<Harness isDirty={true} />)

    const link = document.querySelector(
      'a[href="/dashboard"]'
    ) as HTMLAnchorElement
    const event = new MouseEvent("click", {
      bubbles: true,
      cancelable: true,
    })
    const preventDefault = vi.spyOn(event, "preventDefault")
    const stopPropagation = vi.spyOn(event, "stopPropagation")

    link.dispatchEvent(event)

    expect(confirmSpy).toHaveBeenCalledWith(CONFIRM_MESSAGE)
    expect(preventDefault).toHaveBeenCalled()
    expect(stopPropagation).toHaveBeenCalled()
  })

  it("when dirty, accepting confirm allows navigation", () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true)
    render(<Harness isDirty={true} />)

    const link = document.querySelector(
      'a[href="/dashboard"]'
    ) as HTMLAnchorElement
    const event = new MouseEvent("click", {
      bubbles: true,
      cancelable: true,
    })
    const preventDefault = vi.spyOn(event, "preventDefault")

    link.dispatchEvent(event)

    expect(confirmSpy).toHaveBeenCalledWith(CONFIRM_MESSAGE)
    expect(preventDefault).not.toHaveBeenCalled()
  })

  it("when pristine, does not call confirm on link click", () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(false)
    render(<Harness isDirty={false} />)

    const link = document.querySelector(
      'a[href="/dashboard"]'
    ) as HTMLAnchorElement
    fireEvent.click(link)

    expect(confirmSpy).not.toHaveBeenCalled()
  })

  it("skips hash links, _blank, modifier keys, external, and same pathname", () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(false)
    render(<Harness isDirty={true} />)

    fireEvent.click(document.querySelector('a[href="#section"]')!)
    fireEvent.click(
      document.querySelector('a[href="/dashboard"][target="_blank"]')!
    )
    fireEvent.click(document.querySelector('a[href="https://example.com/external"]')!)
    fireEvent.click(document.querySelector('a[href="/settings"]')!)

    const modEvent = new MouseEvent("click", {
      bubbles: true,
      cancelable: true,
      metaKey: true,
    })
    document
      .querySelector('a[href="/dashboard"]:not([target])')!
      .dispatchEvent(modEvent)

    expect(confirmSpy).not.toHaveBeenCalled()
  })
})
